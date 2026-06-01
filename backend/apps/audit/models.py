from django.db import models
from django.conf import settings


class AuditLog(models.Model):

    ACTION_LOGIN = 'login'
    ACTION_LOGOUT = 'logout'
    ACTION_CREATE = 'create'
    ACTION_UPDATE = 'update'
    ACTION_DELETE = 'delete'
    ACTION_EXPORT = 'export'
    ACTION_VIEW = 'view'

    ACTION_CHOICES = [
        (ACTION_LOGIN, 'Login'),
        (ACTION_LOGOUT, 'Logout'),
        (ACTION_CREATE, 'Created'),
        (ACTION_UPDATE, 'Updated'),
        (ACTION_DELETE, 'Deleted'),
        (ACTION_EXPORT, 'Exported'),
        (ACTION_VIEW, 'Viewed'),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='audit_logs',
        db_index=True
    )
    action = models.CharField(
        max_length=20,
        choices=ACTION_CHOICES,
        db_index=True
    )
    # What kind of object was acted on: Ticket, User, Department etc.
    object_type = models.CharField(max_length=50, blank=True, default='', db_index=True)
    # The ID of that object
    object_id = models.CharField(max_length=50, blank=True, default='')
    # Human readable summary
    description = models.TextField(blank=True, default='')

    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.CharField(max_length=300, blank=True, default='')

    timestamp = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = 'audit_logs'
        ordering = ['-timestamp']
        indexes = [
            # Most common query: logs for a specific user
            models.Index(fields=['user', 'timestamp'], name='idx_audit_user_time'),
            # Filter by object type + action
            models.Index(fields=['object_type', 'action'], name='idx_audit_obj_action'),
        ]

    def __str__(self):
        user_str = self.user.full_name if self.user else 'System'
        return '[{}] {} — {} {}'.format(
            self.timestamp.strftime('%Y-%m-%d %H:%M'),
            user_str,
            self.action,
            self.object_type
        )