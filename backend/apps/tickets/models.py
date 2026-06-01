from django.db import models
from django.conf import settings


class Ticket(models.Model):

    # Status choices — the core workflow
    STATUS_OPEN = 'open'
    STATUS_ASSIGNED = 'assigned'
    STATUS_IN_PROGRESS = 'in_progress'
    STATUS_RESOLVED = 'resolved'
    STATUS_CLOSED = 'closed'

    STATUS_CHOICES = [
        (STATUS_OPEN, 'Open'),
        (STATUS_ASSIGNED, 'Assigned'),
        (STATUS_IN_PROGRESS, 'In Progress'),
        (STATUS_RESOLVED, 'Resolved'),
        (STATUS_CLOSED, 'Closed'),
    ]

    # Priority choices
    PRIORITY_LOW = 'low'
    PRIORITY_MEDIUM = 'medium'
    PRIORITY_HIGH = 'high'
    PRIORITY_CRITICAL = 'critical'

    PRIORITY_CHOICES = [
        (PRIORITY_LOW, 'Low'),
        (PRIORITY_MEDIUM, 'Medium'),
        (PRIORITY_HIGH, 'High'),
        (PRIORITY_CRITICAL, 'Critical'),
    ]

    # Category choices — what type of IT issue
    CATEGORY_HARDWARE = 'hardware'
    CATEGORY_SOFTWARE = 'software'
    CATEGORY_NETWORK = 'network'
    CATEGORY_ACCESS = 'access'
    CATEGORY_OTHER = 'other'

    CATEGORY_CHOICES = [
        (CATEGORY_HARDWARE, 'Hardware'),
        (CATEGORY_SOFTWARE, 'Software'),
        (CATEGORY_NETWORK, 'Network'),
        (CATEGORY_ACCESS, 'Access / Permissions'),
        (CATEGORY_OTHER, 'Other'),
    ]

    title = models.CharField(max_length=255)
    description = models.TextField()
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default=STATUS_OPEN,
        db_index=True   # we filter by status very often
    )
    priority = models.CharField(
        max_length=20,
        choices=PRIORITY_CHOICES,
        default=PRIORITY_MEDIUM,
        db_index=True
    )
    category = models.CharField(
        max_length=20,
        choices=CATEGORY_CHOICES,
        default=CATEGORY_OTHER
    )

    # Who created the ticket
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='created_tickets',
        db_index=True
    )

    # Which IT staff member is handling it
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='assigned_tickets',
        db_index=True
    )

    # Which department this ticket belongs to
    department = models.ForeignKey(
        'accounts.Department',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='tickets',
        db_index=True
    )

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    # When did IT staff actually pick it up
    assigned_at = models.DateTimeField(null=True, blank=True)

    # When was it resolved
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'tickets'
        ordering = ['-created_at']
        indexes = [
            # Composite index — most common query: tickets by status + created_by
            models.Index(fields=['status', 'created_by'], name='idx_ticket_status_creator'),
            # Composite index — IT staff view: their tickets by status
            models.Index(fields=['assigned_to', 'status'], name='idx_ticket_assignee_status'),
        ]

    def __str__(self):
        return 'TKT-{} | {}'.format(self.id, self.title)

    @property
    def ticket_id(self):
        # Display ID like TKT-0042
        return 'TKT-{:04d}'.format(self.id)


class TicketComment(models.Model):
    ticket = models.ForeignKey(
        Ticket,
        on_delete=models.CASCADE,
        related_name='comments',
        db_index=True
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='ticket_comments'
    )
    body = models.TextField()

    # Is this an internal IT note or a reply visible to the employee?
    is_internal = models.BooleanField(
        default=False,
        help_text='Internal notes visible only to IT staff and managers'
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'ticket_comments'
        ordering = ['created_at']

    def __str__(self):
        return 'Comment by {} on {}'.format(self.author.full_name, self.ticket.ticket_id)


class TicketAttachment(models.Model):
    ticket = models.ForeignKey(
        Ticket,
        on_delete=models.CASCADE,
        related_name='attachments'
    )
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE
    )
    file = models.FileField(upload_to='ticket_attachments/%Y/%m/')
    filename = models.CharField(max_length=255)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'ticket_attachments'

    def __str__(self):
        return self.filename