from rest_framework import filters, generics, mixins, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response

from catalog.models import Category, Product
from orders.models import Order
from orders.services import cancel_order, place_order
from .serializers import (CategorySerializer, CheckoutSerializer, OrderSerializer,
                          ProductSerializer, RegisterSerializer, UserSerializer)


class CatalogPagination(PageNumberPagination):
    page_size = 8

    def get_paginated_response(self, data):
        response = super().get_paginated_response(data)
        active = Product.objects.filter(is_active=True)
        response.data['total_count'] = active.count()
        response.data['available_count'] = active.filter(stock__gt=0).count()
        return response


class UnicodeSearchFilter(filters.SearchFilter):
    """Search the casefolded name + description, including Cyrillic on SQLite."""
    def get_search_terms(self, request):
        return [term.casefold() for term in super().get_search_terms(request)]


class ProductViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = ProductSerializer
    permission_classes = [permissions.AllowAny]
    pagination_class = CatalogPagination
    filter_backends = [UnicodeSearchFilter, filters.OrderingFilter]
    search_fields = ['search_text']
    ordering_fields = ['price', 'name', 'created_at']
    ordering = ['-created_at', '-pk']

    def get_queryset(self):
        queryset = Product.objects.filter(is_active=True).select_related('category')
        category = self.request.query_params.get('category')
        if category:
            if not category.isascii() or not category.isdigit() or len(category) > 15:
                return queryset.none()
            queryset = queryset.filter(category_id=int(category))
        if self.request.query_params.get('in_stock', '').lower() in ['true', '1']:
            queryset = queryset.filter(stock__gt=0)
        return queryset


class CategoryList(generics.ListAPIView):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    permission_classes = [permissions.AllowAny]
    pagination_class = None


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]


class ProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer
    http_method_names = ['get', 'patch', 'head', 'options']

    def get_object(self):
        return self.request.user


class OrderViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin,
                   mixins.CreateModelMixin, viewsets.GenericViewSet):
    serializer_class = OrderSerializer
    pagination_class = None

    def get_queryset(self):
        return Order.objects.filter(user=self.request.user).prefetch_related('items')

    def create(self, request, *args, **kwargs):
        serializer = CheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        details = dict(serializer.validated_data)
        items = details.pop('items')
        code = details.pop('promo_code')
        try:
            order = place_order(request.user, details=details, items=items, code=code)
        except ValueError as exc:
            raise ValidationError({'non_field_errors': [str(exc)]}) from exc
        return Response(self.get_serializer(order).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'])
    def cancel(self, request, pk=None):
        order = self.get_object()
        try:
            order = cancel_order(order, request.user)
        except ValueError as exc:
            raise ValidationError({'non_field_errors': [str(exc)]}) from exc
        return Response(self.get_serializer(order).data)
