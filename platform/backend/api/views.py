from collections import Counter
from django.shortcuts import get_object_or_404
from rest_framework import generics, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import JSONParser, FormParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from drf_spectacular.utils import extend_schema, extend_schema_view, OpenApiParameter
from catalog.models import Product, ProductVariant, Category, Brand
from orders.models import Order
from orders.services import place_order, cancel_order, transition_order
from promotions.models import PromoCode
from promotions.services import preview_discount
from .permissions import IsManager
from .serializers import (ProfileSerializer, RegisterSerializer, ProductSerializer, VariantSerializer, CategorySerializer, BrandSerializer, OrderSerializer, CheckoutSerializer, PromoSerializer, PromoCheckSerializer, PromoResultSerializer, TransitionSerializer, ErrorSerializer)


@extend_schema_view(post=extend_schema(description='Create a buyer account. Role flags are never writable.', responses={201: RegisterSerializer, 400: ErrorSerializer}))
class RegisterView(generics.CreateAPIView):
    permission_classes = [AllowAny]
    serializer_class = RegisterSerializer


@extend_schema_view(get=extend_schema(description='Current JWT user and server-calculated manager role.'), patch=extend_schema(description='Update only profile fields; permissions cannot be changed.'))
class ProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = ProfileSerializer
    http_method_names = ['get', 'patch', 'head', 'options']

    def get_object(self):
        return self.request.user


CATALOG_PARAMS = [OpenApiParameter('search', str, description='Unicode case-insensitive name/description search.'), OpenApiParameter('category', int), OpenApiParameter('brand', int), OpenApiParameter('size', str), OpenApiParameter('ordering', str, enum=['price', '-price', 'name', '-name']), OpenApiParameter('page', int, description='Page number, eight products per page.')]


@extend_schema_view(list=extend_schema(description='Active sports products, eight per page. Sizes and their individual stock are included.', parameters=CATALOG_PARAMS), retrieve=extend_schema(description='Active product with size availability.'))
class ProductViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = ProductSerializer
    permission_classes = [AllowAny]
    queryset = Product.objects.filter(is_active=True).select_related('category', 'brand').prefetch_related('variants')

    def get_queryset(self):
        qs = super().get_queryset()
        params = self.request.query_params
        for key in ['category', 'brand']:
            if params.get(key):
                try:
                    value = int(params[key])
                except ValueError:
                    raise serializers.ValidationError({key: ['Ожидается числовой идентификатор.']})
                qs = qs.filter(**{key+'_id': value})
        if params.get('size'):
            qs = qs.filter(variants__size=params['size']).distinct()
        if params.get('search'):
            qs = qs.filter(search_text__contains=params['search'].strip().casefold())
        ordering = params.get('ordering', '-created_at')
        if ordering not in ['price', '-price', 'name', '-name', '-created_at']:
            raise serializers.ValidationError({'ordering': ['Неизвестный порядок сортировки.']})
        return qs.order_by(ordering, 'pk')


class CategoryList(generics.ListAPIView):
    """Public catalog categories."""
    permission_classes = [AllowAny]
    serializer_class = CategorySerializer
    queryset = Category.objects.all()
    pagination_class = None


class BrandList(generics.ListAPIView):
    """Public sports brands."""
    permission_classes = [AllowAny]
    serializer_class = BrandSerializer
    queryset = Brand.objects.all()
    pagination_class = None


class APICart:
    """Adapt validated variant choices to the existing transactional checkout service."""
    def __init__(self, items):
        amounts = Counter()
        for item in items:
            amounts[item['variant_id']] += item['quantity']
        self.data = dict(amounts)
        self.rows = [{'item': variant, 'quantity': amounts[variant.pk]} for variant in ProductVariant.objects.filter(pk__in=amounts).order_by('pk')]


@extend_schema_view(list=extend_schema(description='Only orders owned by the JWT user.'), retrieve=extend_schema(description='Own order. Other users receive 404.'))
class OrderViewSet(viewsets.GenericViewSet, generics.ListAPIView, generics.RetrieveAPIView):
    serializer_class = OrderSerializer
    pagination_class = None
    queryset = Order.objects.all()

    def get_queryset(self):
        return super().get_queryset().filter(user=self.request.user).prefetch_related('items__variant')

    def list(self, request):
        return Response(self.get_serializer(self.get_queryset(), many=True).data)

    def retrieve(self, request, pk=None):
        return Response(self.get_serializer(self.get_object()).data)

    @extend_schema(request=CheckoutSerializer, responses={201: OrderSerializer, 400: ErrorSerializer}, description='Atomic checkout: server prices, size-specific stock, normalized promo and usage limit. Client totals/status/price are ignored. Any failure rolls back every change.')
    def create(self, request):
        serializer = CheckoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        details = dict(serializer.validated_data)
        items = details.pop('items')
        code = details.pop('promo_code')
        try:
            order = place_order(request.user, APICart(items), details, code)
        except (ValueError, ProductVariant.DoesNotExist) as exc:
            raise serializers.ValidationError({'detail': str(exc)})
        return Response(self.get_serializer(order).data, status=status.HTTP_201_CREATED)

    @extend_schema(request=None, responses={200: OrderSerializer, 400: ErrorSerializer}, description='Cancel own new order and restore each size stock exactly once.')
    @action(detail=True, methods=['post'])
    def cancel(self, request, pk=None):
        try:
            order = cancel_order(self.get_object(), request.user)
        except ValueError as exc:
            raise serializers.ValidationError({'detail': str(exc)})
        return Response(self.get_serializer(order).data)


class StaffOrderViewSet(OrderViewSet):
    permission_classes = [IsManager]
    http_method_names = ['get', 'post', 'head', 'options']

    def get_queryset(self):
        qs = Order.objects.all().prefetch_related('items__variant')
        if self.request.query_params.get('status'):
            qs = qs.filter(status=self.request.query_params['status'])
        return qs

    @extend_schema(parameters=[OpenApiParameter('status', str, enum=list(Order.Status.values))], description='Manager list across all customers; optional exact status filter.')
    def list(self, request):
        return super().list(request)

    @extend_schema(request=TransitionSerializer, responses={200: OrderSerializer, 400: ErrorSerializer}, description='Only new→confirmed→shipped→done, or cancellation from new/confirmed. Uses the shared service transition rules.')
    @action(detail=True, methods=['post'])
    def transition(self, request, pk=None):
        serializer = TransitionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = self.get_object()
        target = serializer.validated_data['status']
        try:
            if target == Order.Status.CANCELLED:
                order = cancel_order(order, request.user, manager=True)
            else:
                transition_order(order, target, request.user)
                order.refresh_from_db()
        except ValueError as exc:
            raise serializers.ValidationError({'detail': str(exc)})
        return Response(self.get_serializer(order).data)


@extend_schema_view(list=extend_schema(description='All catalog objects, including inactive items.'), create=extend_schema(description='Create sports product. Upload image using multipart/form-data; then add size variants.'), partial_update=extend_schema(description='Edit product fields or replace photograph through multipart/form-data.'))
class StaffProductViewSet(viewsets.ModelViewSet):
    permission_classes = [IsManager]
    serializer_class = ProductSerializer
    queryset = Product.objects.all().select_related('category', 'brand').prefetch_related('variants')
    parser_classes = [JSONParser, FormParser, MultiPartParser]
    http_method_names = ['get', 'post', 'patch', 'head', 'options']


class StaffVariantViewSet(viewsets.ModelViewSet):
    """Manager creates or edits size-specific inventory. SKU may be generated automatically."""
    permission_classes = [IsManager]
    serializer_class = VariantSerializer
    queryset = ProductVariant.objects.all()
    http_method_names = ['get', 'post', 'patch', 'head', 'options']


class StaffPromoViewSet(viewsets.ModelViewSet):
    """Manager promo administration. Set is_active=false to deactivate. Usage count is read only."""
    permission_classes = [IsManager]
    serializer_class = PromoSerializer
    queryset = PromoCode.objects.all().order_by('-pk')
    pagination_class = None
    http_method_names = ['get', 'post', 'patch', 'head', 'options']


class PromoCheckView(generics.GenericAPIView):
    permission_classes = [AllowAny]
    serializer_class = PromoCheckSerializer

    @extend_schema(responses={200: PromoResultSerializer, 400: ErrorSerializer}, description='Preview discount for the provided subtotal. Checkout independently recomputes subtotal from current database prices and consumes promo usage atomically.')
    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        discount, error = preview_discount(data['code'], data['subtotal'])
        if error:
            raise serializers.ValidationError({'detail': error})
        return Response(PromoResultSerializer({'code':data['code'].strip().upper(), 'discount':discount, 'total':data['subtotal']-discount, 'valid':True}).data)
