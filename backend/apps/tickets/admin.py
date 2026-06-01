from django.contrib import admin
from .models import Ticket, TicketComment, TicketAttachment


class TicketCommentInline(admin.TabularInline):
    model = TicketComment
    extra = 0
    readonly_fields = ['author', 'created_at']


@admin.register(Ticket)
class TicketAdmin(admin.ModelAdmin):
    list_display = [
        'ticket_id', 'title', 'status', 'priority',
        'created_by', 'assigned_to', 'created_at'
    ]
    list_filter = ['status', 'priority', 'category', 'department']
    search_fields = ['title', 'description']
    ordering = ['-created_at']
    readonly_fields = ['created_at', 'updated_at', 'assigned_at', 'resolved_at']
    inlines = [TicketCommentInline]

    def ticket_id(self, obj):
        return obj.ticket_id
    ticket_id.short_description = 'Ticket ID'


@admin.register(TicketComment)
class TicketCommentAdmin(admin.ModelAdmin):
    list_display = ['ticket', 'author', 'is_internal', 'created_at']
    list_filter = ['is_internal']
    search_fields = ['body']