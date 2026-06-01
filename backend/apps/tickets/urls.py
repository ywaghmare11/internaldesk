from django.urls import path, include
from rest_framework.routers import DefaultRouter
from rest_framework_nested import routers as nested_routers
from . import views

# Main router
router = DefaultRouter()
router.register(r'', views.TicketViewSet, basename='tickets')

urlpatterns = [
    path('', include(router.urls)),
    # Comments as nested: /api/v1/tickets/{ticket_pk}/comments/
    path(
        '<int:ticket_pk>/comments/',
        views.TicketCommentViewSet.as_view({'get': 'list', 'post': 'create'}),
        name='ticket-comments-list'
    ),
    path(
        '<int:ticket_pk>/comments/<int:pk>/',
        views.TicketCommentViewSet.as_view({
            'get': 'retrieve',
            'patch': 'partial_update',
            'delete': 'destroy'
        }),
        name='ticket-comments-detail'
    ),
]



