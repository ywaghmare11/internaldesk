import logging
from .models import AuditLog

logger = logging.getLogger('apps.audit')


def log_action(user, action, object_type='', object_id='',
               description='', ip_address=None, request=None):
    """
    Central function to create audit log entries.
    Called from views whenever something significant happens.

    Usage:
        log_action(request.user, 'create', 'Ticket', ticket.id,
                   'Created ticket TKT-0042', request=request)
    """
    try:
        ip = ip_address
        user_agent = ''

        if request:
            ip = ip or _get_client_ip(request)
            user_agent = request.META.get('HTTP_USER_AGENT', '')[:300]

        AuditLog.objects.create(
            user=user,
            action=action,
            object_type=object_type,
            object_id=str(object_id),
            description=description,
            ip_address=ip,
            user_agent=user_agent,
        )
    except Exception as e:
        # Never let audit logging break the actual request
        logger.error('Failed to write audit log: {}'.format(str(e)))


def _get_client_ip(request):
    x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
    if x_forwarded_for:
        return x_forwarded_for.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR')