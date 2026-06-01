from rest_framework import serializers
from apps.tickets.models import Ticket


class TicketReportSerializer(serializers.ModelSerializer):
    """
    Flat serializer for report table and CSV export.
    Everything denormalized — no nested objects.
    The manager should be able to open the CSV in Excel directly.
    """
    created_by_name = serializers.CharField(
        source='created_by.full_name', read_only=True
    )
    created_by_email = serializers.CharField(
        source='created_by.email', read_only=True
    )
    assigned_to_name = serializers.CharField(
        source='assigned_to.full_name', read_only=True, default=''
    )
    department_name = serializers.CharField(
        source='department.name', read_only=True, default=''
    )
    ticket_id = serializers.CharField(read_only=True)
    # Human-readable date strings for CSV
    created_at_display = serializers.SerializerMethodField()
    resolved_at_display = serializers.SerializerMethodField()

    class Meta:
        model = Ticket
        fields = [
            'ticket_id', 'title', 'status', 'priority', 'category',
            'created_by_name', 'created_by_email',
            'assigned_to_name', 'department_name',
            'created_at_display', 'resolved_at_display',
            'created_at', 'resolved_at',
        ]

    def get_created_at_display(self, obj):
        if obj.created_at:
            return obj.created_at.strftime('%d-%m-%Y %H:%M')
        return ''

    def get_resolved_at_display(self, obj):
        if obj.resolved_at:
            return obj.resolved_at.strftime('%d-%m-%Y %H:%M')
        return ''