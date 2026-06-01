import csv
import logging
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import generics
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from apps.tickets.models import Ticket
from apps.accounts.permissions import IsAdminOrManager, IsITStaffOrAbove
from apps.audit.utils import log_action
from .serializers import TicketReportSerializer
from .filters import TicketReportFilter

logger = logging.getLogger('apps.reports')


class TicketReportListView(generics.ListAPIView):
    """
    GET /api/v1/reports/tickets/
    Paginated, filterable list of tickets for reporting.
    Admin and manager only.
    """
    permission_classes = [IsAdminOrManager]
    serializer_class = TicketReportSerializer
    filterset_class = TicketReportFilter
    ordering_fields = ['created_at', 'resolved_at', 'status', 'priority']
    ordering = ['-created_at']

    def get_queryset(self):
        # select_related prevents N+1 — one query fetches everything
        return Ticket.objects.select_related(
            'created_by', 'assigned_to', 'department'
        ).all()


class TicketCSVExportView(APIView):
    """
    GET /api/v1/reports/tickets/export/
    Downloads a CSV of filtered tickets.
    Same filters as TicketReportListView but returns file instead of JSON.
    """
    permission_classes = [IsAdminOrManager]

    def get(self, request):
        # Apply same filters manually
        filterset = TicketReportFilter(
            request.GET,
            queryset=Ticket.objects.select_related(
                'created_by', 'assigned_to', 'department'
            ).all()
        )
        qs = filterset.qs

        # Generate filename with timestamp
        now_str = timezone.now().strftime('%Y%m%d_%H%M')
        filename = 'tickets_report_{}.csv'.format(now_str)

        # Create HTTP response with CSV content type
        response = HttpResponse(content_type='text/csv')
        response['Content-Disposition'] = 'attachment; filename="{}"'.format(filename)

        writer = csv.writer(response)

        # Header row
        writer.writerow([
            'Ticket ID', 'Title', 'Status', 'Priority', 'Category',
            'Raised By', 'Email', 'Assigned To', 'Department',
            'Created At', 'Resolved At',
        ])

        # Data rows
        for ticket in qs:
            writer.writerow([
                ticket.ticket_id,
                ticket.title,
                ticket.get_status_display(),
                ticket.get_priority_display(),
                ticket.get_category_display(),
                ticket.created_by.full_name if ticket.created_by else '',
                ticket.created_by.email if ticket.created_by else '',
                ticket.assigned_to.full_name if ticket.assigned_to else '',
                ticket.department.name if ticket.department else '',
                ticket.created_at.strftime('%d-%m-%Y %H:%M') if ticket.created_at else '',
                ticket.resolved_at.strftime('%d-%m-%Y %H:%M') if ticket.resolved_at else '',
            ])

        # Log the export action
        log_action(
            user=request.user,
            action='export',
            object_type='TicketReport',
            description='Exported {} tickets to CSV'.format(qs.count()),
            request=request
        )

        logger.info('User {} exported {} tickets to CSV'.format(
            request.user.email, qs.count()
        ))

        return response


class DashboardStatsView(APIView):
    """
    GET /api/v1/reports/dashboard/
    Returns all numbers needed for the dashboard in one query.
    Only one API call from frontend — not 5 separate calls.
    """
    permission_classes = [IsITStaffOrAbove]

    def get(self, request):
        from django.db.models import Count, Q
        from apps.audit.models import AuditLog

        user = request.user

        # Base queryset — role-scoped
        if user.role == 'manager' and user.department:
            ticket_qs = Ticket.objects.filter(department=user.department)
        else:
            ticket_qs = Ticket.objects.all()

        # One aggregation query — not 8 separate queries
        ticket_stats = ticket_qs.aggregate(
            total=Count('id'),
            open=Count('id', filter=Q(status='open')),
            assigned=Count('id', filter=Q(status='assigned')),
            in_progress=Count('id', filter=Q(status='in_progress')),
            resolved=Count('id', filter=Q(status='resolved')),
            closed=Count('id', filter=Q(status='closed')),
            critical=Count('id', filter=Q(priority='critical')),
            high=Count('id', filter=Q(priority='high')),
        )

        # Tickets by category — for the breakdown table
        by_category = list(
            ticket_qs.values('category')
            .annotate(count=Count('id'))
            .order_by('-count')
        )

        # Recent 5 tickets — for the dashboard table
        recent_tickets = ticket_qs.select_related(
            'created_by', 'assigned_to', 'department'
        ).order_by('-created_at')[:5]

        from apps.tickets.serializers import TicketListSerializer
        recent_data = TicketListSerializer(
            recent_tickets, many=True, context={'request': request}
        ).data

        # Total active users
        from django.contrib.auth import get_user_model
        User = get_user_model()
        total_users = User.objects.filter(is_active=True).count()

        return Response({
            'ticket_stats': ticket_stats,
            'by_category': by_category,
            'recent_tickets': recent_data,
            'total_users': total_users,
        })