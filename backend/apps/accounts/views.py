#accounts/views.py
import logging
from rest_framework import generics, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import get_user_model
from django.db.models import Count

from apps.audit.utils import log_action

from .models import Department
from .serializers import (
    CustomTokenObtainPairSerializer,
    DepartmentSerializer,
    UserListSerializer,
    UserCreateSerializer,
    UserUpdateSerializer,
    ChangePasswordSerializer,
)
from .permissions import  IsAdminOrManager

logger = logging.getLogger('apps.accounts')
User = get_user_model()


class LoginView(TokenObtainPairView):
    """
    POST /api/v1/auth/login/
    Returns access + refresh tokens with user info.
    """
    permission_classes = [AllowAny]
    serializer_class = CustomTokenObtainPairSerializer

    def post(self, request, *args, **kwargs):
        # Capture IP for audit
        ip = self._get_client_ip(request)
        response = super().post(request, *args, **kwargs)

        if response.status_code == 200:

            # Update last login IP
            email = request.data.get('email')
            try:
                user = User.objects.get(email=email)
                user.last_login_ip = ip
                user.save(update_fields=['last_login_ip'])

                log_action(
                    user=user,
                    action='login',
                    object_type='User',
                    object_id=user.id,
                    description='User logged in',
                    ip_address=ip,
                    request=request
                )
                logger.info(f"User {email} logged in from {ip}")
            except User.DoesNotExist:
                pass

        return response

    def _get_client_ip(self, request):
        x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
        if x_forwarded_for:
            return x_forwarded_for.split(',')[0].strip()
        return request.META.get('REMOTE_ADDR')


class LogoutView(generics.GenericAPIView):
    """
    POST /api/v1/auth/logout/
    Invalidates refresh token (client should delete tokens).
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        # In production with blacklisting, you'd blacklist the refresh token.
        # For simplicity we just return 200 — client deletes local tokens.
        logger.info(f"User {request.user.email} logged out")
        return Response(
            {'detail': 'Successfully logged out.'},
            status=status.HTTP_200_OK
        )


class MeView(generics.RetrieveUpdateAPIView):
    """
    GET  /api/v1/auth/me/  — get current user info
    PATCH /api/v1/auth/me/ — update own profile
    """
    permission_classes = [IsAuthenticated]
    serializer_class = UserListSerializer

    def get_object(self):
        return self.request.user


class ChangePasswordView(generics.GenericAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = ChangePasswordSerializer

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = request.user
        if not user.check_password(serializer.validated_data['current_password']):
            return Response(
                {'current_password': ['Wrong password.']},
                status=status.HTTP_400_BAD_REQUEST
            )

        user.set_password(serializer.validated_data['new_password'])
        user.save()
        logger.info(f"Password changed for user {user.email}")
        return Response({'detail': 'Password updated successfully.'})


class UserViewSet(viewsets.ModelViewSet):
    """
    Full CRUD for users. Only Admin/Manager can access.
    GET    /api/v1/auth/users/
    POST   /api/v1/auth/users/
    GET    /api/v1/auth/users/{id}/
    PATCH  /api/v1/auth/users/{id}/
    DELETE /api/v1/auth/users/{id}/
    """
    permission_classes = [IsAdminOrManager]
    filter_backends_fields = ['role', 'department', 'is_active']
    search_fields = ['email', 'full_name']
    ordering_fields = ['full_name', 'date_joined', 'role']
    ordering = ['full_name']

    def get_queryset(self):
        # Always use select_related to avoid N+1 on department
        return User.objects.select_related('department').all()

    def get_serializer_class(self):
        if self.action == 'create':
            return UserCreateSerializer
        if self.action in ('update', 'partial_update'):
            return UserUpdateSerializer
        return UserListSerializer

    def destroy(self, request, *args, **kwargs):
        # Don't hard delete — deactivate instead
        user = self.get_object()
        user.is_active = False
        user.save(update_fields=['is_active'])
        logger.info(
            f"User {user.email} deactivated by {request.user.email}"
        )
        return Response(
            {'detail': 'User deactivated.'},
            status=status.HTTP_200_OK
        )


class DepartmentViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAdminOrManager]
    serializer_class = DepartmentSerializer

    def get_queryset(self):
        return Department.objects.annotate(
            member_count=Count('members')
        ).order_by('name')