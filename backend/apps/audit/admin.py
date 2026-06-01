from django.contrib import admin
from .models import AuditLog


@admin.register(AuditLog)
class AuditLogAdmin(admin.ModelAdmin):
    list_display = [
        'timestamp', 'user', 'action', 'object_type',
        'object_id', 'ip_address'
    ]
    list_filter = ['action', 'object_type']
    search_fields = ['user__full_name', 'description', 'ip_address']
    ordering = ['-timestamp']
    readonly_fields = [
        'user', 'action', 'object_type', 'object_id',
        'description', 'ip_address', 'user_agent', 'timestamp'
    ]

    def has_add_permission(self, request):
        return False   # Audit logs should never be manually added

    def has_delete_permission(self, request, obj=None):
        return False   # Never delete audit logs