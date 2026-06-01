from rest_framework import serializers
from django.contrib.auth import get_user_model
from .models import Ticket, TicketComment, TicketAttachment

User = get_user_model()


class CommentAuthorSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'full_name', 'role']


class TicketCommentSerializer(serializers.ModelSerializer):
    author_detail = CommentAuthorSerializer(source='author', read_only=True)

    class Meta:
        model = TicketComment
        fields = [
            'id', 'ticket', 'author', 'author_detail',
            'body', 'is_internal', 'created_at', 'updated_at'
        ]
        read_only_fields = ['author', 'created_at', 'updated_at']

    def validate(self, data):
        request = self.context.get('request')
        # Only IT staff and managers can post internal notes
        if data.get('is_internal') and request:
            if request.user.role not in ('admin', 'manager', 'it_staff'):
                raise serializers.ValidationError(
                    'Only IT staff can post internal notes.'
                )
        return data


class TicketAttachmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = TicketAttachment
        fields = ['id', 'ticket', 'file', 'filename', 'uploaded_at']
        read_only_fields = ['uploaded_by', 'uploaded_at']


class TicketListSerializer(serializers.ModelSerializer):
    """
    Lightweight serializer for listing tickets.
    We don't load comments here — that would be N+1.
    """
    created_by_name = serializers.CharField(
        source='created_by.full_name', read_only=True
    )
    assigned_to_name = serializers.CharField(
        source='assigned_to.full_name', read_only=True, default=''
    )
    department_name = serializers.CharField(
        source='department.name', read_only=True, default=''
    )
    ticket_id = serializers.CharField(read_only=True)

    class Meta:
        model = Ticket
        fields = [
            'id', 'ticket_id', 'title', 'status', 'priority', 'category',
            'created_by', 'created_by_name',
            'assigned_to', 'assigned_to_name',
            'department', 'department_name',
            'created_at', 'updated_at', 'resolved_at',
        ]


class TicketDetailSerializer(serializers.ModelSerializer):
    """
    Full serializer for single ticket view — includes comments.
    """
    created_by_name = serializers.CharField(
        source='created_by.full_name', read_only=True
    )
    assigned_to_name = serializers.CharField(
        source='assigned_to.full_name', read_only=True, default=''
    )
    department_name = serializers.CharField(
        source='department.name', read_only=True, default=''
    )
    ticket_id = serializers.CharField(read_only=True)
    comments = serializers.SerializerMethodField()
    attachments = TicketAttachmentSerializer(many=True, read_only=True)

    class Meta:
        model = Ticket
        fields = [
            'id', 'ticket_id', 'title', 'description',
            'status', 'priority', 'category',
            'created_by', 'created_by_name',
            'assigned_to', 'assigned_to_name',
            'department', 'department_name',
            'created_at', 'updated_at',
            'assigned_at', 'resolved_at',
            'comments', 'attachments',
        ]

    def get_comments(self, obj):
        request = self.context.get('request')
        # Employees cannot see internal notes
        if request and request.user.role == 'employee':
            qs = obj.comments.filter(is_internal=False)
        else:
            qs = obj.comments.all()
        return TicketCommentSerializer(
            qs, many=True, context=self.context
        ).data


class TicketCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Ticket
        fields = [
            'title', 'description', 'priority', 'category', 'department'
        ]

    def create(self, validated_data):
        request = self.context['request']
        validated_data['created_by'] = request.user
        # If user is in a department, auto-set it
        if not validated_data.get('department') and request.user.department:
            validated_data['department'] = request.user.department
        return Ticket.objects.create(**validated_data)


class TicketUpdateSerializer(serializers.ModelSerializer):
    """
    For IT staff updating ticket status and assignment.
    """
    class Meta:
        model = Ticket
        fields = ['status', 'priority', 'assigned_to', 'category']

    def validate_status(self, value):
        instance = self.instance
        if instance:
            # Validate status transitions — can't jump from open to closed
            valid_transitions = {
                'open': ['assigned', 'closed'],
                'assigned': ['in_progress', 'open'],
                'in_progress': ['resolved', 'assigned'],
                'resolved': ['closed', 'in_progress'],
                'closed': [],   # terminal state
            }
            allowed = valid_transitions.get(instance.status, [])
            if value not in allowed and value != instance.status:
                raise serializers.ValidationError(
                    'Cannot change status from {} to {}.'.format(
                        instance.status, value
                    )
                )
        return value

    def update(self, instance, validated_data):
        from django.utils import timezone
        new_status = validated_data.get('status', instance.status)
        new_assignee = validated_data.get('assigned_to', instance.assigned_to)

        # Auto-set timestamps based on status change
        if new_assignee and not instance.assigned_to:
            validated_data['assigned_at'] = timezone.now()
            if new_status == 'open':
                validated_data['status'] = 'assigned'

        if new_status == 'resolved' and instance.status != 'resolved':
            validated_data['resolved_at'] = timezone.now()

        return super().update(instance, validated_data)