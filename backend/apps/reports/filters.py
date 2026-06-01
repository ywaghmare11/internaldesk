import django_filters
from apps.tickets.models import Ticket


class TicketReportFilter(django_filters.FilterSet):
    created_from = django_filters.DateFilter(
        field_name='created_at', lookup_expr='date__gte'
    )
    created_to = django_filters.DateFilter(
        field_name='created_at', lookup_expr='date__lte'
    )
    resolved_from = django_filters.DateFilter(
        field_name='resolved_at', lookup_expr='date__gte'
    )
    resolved_to = django_filters.DateFilter(
        field_name='resolved_at', lookup_expr='date__lte'
    )

    class Meta:
        model = Ticket
        fields = [
            'status', 'priority', 'category',
            'department', 'assigned_to',
            'created_from', 'created_to',
            'resolved_from', 'resolved_to',
        ]