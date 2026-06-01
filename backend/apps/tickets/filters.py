import django_filters
from .models import Ticket


class TicketFilter(django_filters.FilterSet):
    # Date range filters
    created_from = django_filters.DateFilter(
        field_name='created_at', lookup_expr='date__gte'
    )
    created_to = django_filters.DateFilter(
        field_name='created_at', lookup_expr='date__lte'
    )
    # Search in title and description
    search = django_filters.CharFilter(method='filter_search')

    def filter_search(self, queryset, name, value):
        return queryset.filter(
            title__icontains=value
        ) | queryset.filter(
            description__icontains=value
        )

    class Meta:
        model = Ticket
        fields = [
            'status', 'priority', 'category',
            'created_by', 'assigned_to', 'department',
            'created_from', 'created_to',
        ]