from rest_framework.permissions import BasePermission
from .serializers import is_manager


class IsManager(BasePermission):
    message = 'Требуются права менеджера.'

    def has_permission(self, request, view):
        return is_manager(request.user)
