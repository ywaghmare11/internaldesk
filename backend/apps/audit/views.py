from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from .models import AuditLog
from .serializers import AuditLogSerializer
from .filters import AuditLogFilter
from apps.accounts.permissions import IsAdminRole


class AuditLogViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Read-only. Only admin can see all logs.
    GET /api/v1/audit/logs/
    GET /api/v1/audit/logs/{id}/
    """
    permission_classes = [IsAdminRole]
    serializer_class = AuditLogSerializer
    filterset_class = AuditLogFilter
    search_fields = ['description', 'object_type', 'user__full_name']
    ordering_fields = ['timestamp', 'action', 'object_type']
    ordering = ['-timestamp']

    def get_queryset(self):
        return AuditLog.objects.select_related('user').all()