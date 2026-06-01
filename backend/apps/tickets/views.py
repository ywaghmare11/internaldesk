import logging
from rest_framework import viewsets, generics, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django.utils import timezone

from apps.audit.utils import log_action

from .models import Ticket, TicketComment, TicketAttachment
from .serializers import (
    TicketListSerializer,
    TicketDetailSerializer,
    TicketCreateSerializer,
    TicketUpdateSerializer,
    TicketCommentSerializer,
    TicketAttachmentSerializer,
)
from .filters import TicketFilter
from apps.accounts.permissions import IsITStaffOrAbove, IsAdminOrManager

logger = logging.getLogger('apps.tickets')


class TicketViewSet(viewsets.ModelViewSet):
    """
    Main ticket CRUD.

    GET    /api/v1/tickets/           — list (filtered by role)
    POST   /api/v1/tickets/           — create new ticket
    GET    /api/v1/tickets/{id}/      — ticket detail with comments
    PATCH  /api/v1/tickets/{id}/      — update ticket (IT staff)
    DELETE /api/v1/tickets/{id}/      — not allowed (tickets are permanent records)

    Extra actions:
    POST   /api/v1/tickets/{id}/assign/    — assign to IT staff
    POST   /api/v1/tickets/{id}/close/     — close ticket
    GET    /api/v1/tickets/my_tickets/     — current user's own tickets
    GET    /api/v1/tickets/stats/          — dashboard stats
    """

    permission_classes = [IsAuthenticated]
    filterset_class = TicketFilter
    search_fields = ['title', 'description']
    ordering_fields = ['created_at', 'updated_at', 'priority', 'status']
    ordering = ['-created_at']

    def get_queryset(self):
        user = self.request.user

        # Base queryset with select_related to avoid N+1
        # We always need created_by, assigned_to, department names
        base_qs = Ticket.objects.select_related(
            'created_by',
            'assigned_to',
            'department'
        )

        # Role-based data visibility
        if user.role == 'employee':
            # Employees see only their own tickets
            return base_qs.filter(created_by=user)

        elif user.role == 'it_staff':
            # IT staff see all tickets (they work on any)
            return base_qs.all()

        elif user.role == 'manager':
            # Managers see tickets from their department
            if user.department:
                return base_qs.filter(department=user.department)
            return base_qs.all()

        elif user.role == 'admin':
            # Admin sees everything
            return base_qs.all()

        return base_qs.none()

    def get_serializer_class(self):
        if self.action == 'create':
            return TicketCreateSerializer
        if self.action in ('update', 'partial_update'):
            return TicketUpdateSerializer
        if self.action == 'retrieve':
            return TicketDetailSerializer
        return TicketListSerializer

    def get_permissions(self):
        if self.action in ('update', 'partial_update', 'assign'):
            return [IsITStaffOrAbove()]
        if self.action == 'destroy':
            return [IsAdminOrManager()]
        return [IsAuthenticated()]

    def destroy(self, request, *args, **kwargs):
        # Hard delete is not allowed — tickets are audit records
        return Response(
            {'detail': 'Tickets cannot be deleted. Close the ticket instead.'},
            status=status.HTTP_405_METHOD_NOT_ALLOWED
        )

    @action(detail=False, methods=['get'], url_path='my-tickets')
    def my_tickets(self, request):
        """GET /api/v1/tickets/my-tickets/ — always returns current user's tickets"""
        qs = Ticket.objects.filter(
            created_by=request.user
        ).select_related('created_by', 'assigned_to', 'department')
        page = self.paginate_queryset(qs)
        if page is not None:
            serializer = TicketListSerializer(page, many=True, context={'request': request})
            return self.get_paginated_response(serializer.data)
        serializer = TicketListSerializer(qs, many=True, context={'request': request})
        return Response(serializer.data)

    @action(detail=True, methods=['post'], url_path='assign',
            permission_classes=[IsITStaffOrAbove])
    def assign(self, request, pk=None):
        """POST /api/v1/tickets/{id}/assign/ — assign ticket to an IT staff member"""
        ticket = self.get_object()
        assignee_id = request.data.get('assigned_to')

        if not assignee_id:
            return Response(
                {'detail': 'assigned_to is required.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        from django.contrib.auth import get_user_model
        User = get_user_model()

        try:
            assignee = User.objects.get(id=assignee_id, role='it_staff', is_active=True)
        except User.DoesNotExist:
            return Response(
                {'detail': 'IT staff member not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        ticket.assigned_to = assignee
        ticket.status = Ticket.STATUS_ASSIGNED
        ticket.assigned_at = timezone.now()
        ticket.save(update_fields=['assigned_to', 'status', 'assigned_at', 'updated_at'])

        # Inside assign action, after saving, add:
        log_action(
            user=request.user,
            action='update',
            object_type='Ticket',
            object_id=ticket.id,
            description='Assigned {} to {}'.format(
                ticket.ticket_id, assignee.full_name
            ),
            request=request
        )

        logger.info('Ticket {} assigned to {} by {}'.format(
            ticket.ticket_id, assignee.full_name, request.user.full_name
        ))

        return Response(
            TicketDetailSerializer(ticket, context={'request': request}).data
        )

    @action(detail=True, methods=['post'], url_path='close',
            permission_classes=[IsITStaffOrAbove])
    def close(self, request, pk=None):
        """POST /api/v1/tickets/{id}/close/"""
        ticket = self.get_object()

        if ticket.status == Ticket.STATUS_CLOSED:
            return Response(
                {'detail': 'Ticket is already closed.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        ticket.status = Ticket.STATUS_CLOSED
        if not ticket.resolved_at:
            ticket.resolved_at = timezone.now()
        ticket.save(update_fields=['status', 'resolved_at', 'updated_at'])

        return Response({'detail': 'Ticket closed successfully.'})

    @action(detail=False, methods=['get'], url_path='stats',
            permission_classes=[IsAdminOrManager])
    def stats(self, request):
        """GET /api/v1/tickets/stats/ — summary numbers for dashboard"""
        from django.db.models import Count, Q

        qs = self.get_queryset()

        data = qs.aggregate(
            total=Count('id'),
            open=Count('id', filter=Q(status='open')),
            assigned=Count('id', filter=Q(status='assigned')),
            in_progress=Count('id', filter=Q(status='in_progress')),
            resolved=Count('id', filter=Q(status='resolved')),
            closed=Count('id', filter=Q(status='closed')),
            critical=Count('id', filter=Q(priority='critical')),
            high=Count('id', filter=Q(priority='high')),
        )

        return Response(data)
    
    def perform_create(self, serializer):
        ticket = serializer.save()
        log_action(
            user=self.request.user,
            action='create',
            object_type='Ticket',
            object_id=ticket.id,
            description='Created ticket: {}'.format(ticket.title),
            request=self.request
        )

    


class TicketCommentViewSet(viewsets.ModelViewSet):
    """
    GET    /api/v1/tickets/{ticket_pk}/comments/
    POST   /api/v1/tickets/{ticket_pk}/comments/
    PATCH  /api/v1/tickets/{ticket_pk}/comments/{id}/
    """
    permission_classes = [IsAuthenticated]
    serializer_class = TicketCommentSerializer

    def get_queryset(self):
        user = self.request.user
        ticket_pk = self.kwargs.get('ticket_pk')
        qs = TicketComment.objects.filter(
            ticket_id=ticket_pk
        ).select_related('author')

        # Employees only see non-internal comments
        if user.role == 'employee':
            qs = qs.filter(is_internal=False)

        return qs

    def perform_create(self, serializer):
        ticket_pk = self.kwargs.get('ticket_pk')
        ticket = Ticket.objects.get(pk=ticket_pk)
        serializer.save(author=self.request.user, ticket=ticket)

    def destroy(self, request, *args, **kwargs):
        comment = self.get_object()
        # Only author or admin can delete
        if comment.author != request.user and request.user.role != 'admin':
            return Response(
                {'detail': 'You cannot delete this comment.'},
                status=status.HTTP_403_FORBIDDEN
            )
        return super().destroy(request, *args, **kwargs)