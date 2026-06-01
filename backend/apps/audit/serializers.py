from rest_framework import serializers
from .models import AuditLog


class AuditLogSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(
        source='user.full_name',
        read_only=True,
        default='System'
    )
    user_email = serializers.CharField(
        source='user.email',
        read_only=True,
        default=''
    )
    user_role = serializers.CharField(
        source='user.role',
        read_only=True,
        default=''
    )

    class Meta:
        model = AuditLog
        fields = [
            'id', 'user', 'user_name', 'user_email', 'user_role',
            'action', 'object_type', 'object_id',
            'description', 'ip_address', 'timestamp'
        ]