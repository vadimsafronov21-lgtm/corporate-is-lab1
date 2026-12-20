import re
from uuid import uuid4
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers
from catalog.models import Product, Category, Brand, ProductVariant
from orders.models import Order, OrderItem
from promotions.models import PromoCode


def is_manager(user):
    return user.is_authenticated and (user.is_superuser or (user.is_staff and user.groups.filter(name='Менеджеры').exists() and user.has_perm('orders.change_order')))


class ProfileSerializer(serializers.ModelSerializer):
    is_manager = serializers.SerializerMethodField()

    def get_is_manager(self, obj) -> bool:
        return is_manager(obj)

    class Meta:
        model = get_user_model()
        fields = ['id', 'username', 'first_name', 'last_name', 'email', 'phone', 'is_manager']
        read_only_fields = ['id', 'username', 'is_manager']


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True)

    class Meta:
        model = get_user_model()
        fields = ['username', 'password', 'first_name', 'email', 'phone']

    def validate(self, attrs):
        try:
            validate_password(attrs['password'], get_user_model()(username=attrs['username'], email=attrs.get('email', '')))
        except DjangoValidationError as exc:
            raise serializers.ValidationError({'password': exc.messages})
        return attrs

    def create(self, validated_data):
        return get_user_model().objects.create_user(**validated_data)


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ['id', 'name', 'slug']


class BrandSerializer(serializers.ModelSerializer):
    class Meta:
        model = Brand
        fields = ['id', 'name']


class VariantSerializer(serializers.ModelSerializer):
    sku = serializers.CharField(required=False)

    class Meta:
        model = ProductVariant
        fields = ['id', 'product', 'size', 'sku', 'stock']
        extra_kwargs = {'stock': {'min_value': 0}}

    def create(self, validated_data):
        validated_data.setdefault('sku', 'SHIFT-' + uuid4().hex[:20])
        return super().create(validated_data)


class ProductSerializer(serializers.ModelSerializer):
    variants = VariantSerializer(many=True, read_only=True)
    category_name = serializers.CharField(source='category.name', read_only=True)
    brand_name = serializers.CharField(source='brand.name', read_only=True)
    stock = serializers.IntegerField(read_only=True)

    class Meta:
        model = Product
        fields = ['id', 'name', 'slug', 'description', 'price', 'image', 'category', 'category_name', 'brand', 'brand_name', 'variants', 'stock', 'is_active']


class OrderItemSerializer(serializers.ModelSerializer):
    size = serializers.CharField(source='variant.size', read_only=True)
    variant_id = serializers.IntegerField(read_only=True)
    product_id = serializers.IntegerField(read_only=True)
    line_total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = OrderItem
        fields = ['id', 'variant_id', 'product_id', 'size', 'name', 'price', 'quantity', 'line_total']


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    allowed_transitions = serializers.SerializerMethodField()
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    def get_allowed_transitions(self, obj) -> list[str]:
        from orders.services import allowed_transitions
        return allowed_transitions(obj, self.context['request'].user)

    class Meta:
        model = Order
        fields = ['id', 'user', 'name', 'phone', 'email', 'address', 'comment', 'status', 'status_display', 'subtotal', 'discount', 'promo_code', 'total', 'created_at', 'items', 'allowed_transitions']
        read_only_fields = fields


class CheckoutItemSerializer(serializers.Serializer):
    variant_id = serializers.IntegerField(min_value=1)
    quantity = serializers.IntegerField(min_value=1, max_value=100000)


class CheckoutSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=150)
    phone = serializers.CharField(max_length=30)
    email = serializers.EmailField()
    address = serializers.CharField(max_length=300)
    comment = serializers.CharField(required=False, allow_blank=True, default='')
    promo_code = serializers.CharField(required=False, allow_blank=True, default='', max_length=40)
    items = CheckoutItemSerializer(many=True, allow_empty=False)

    def validate_items(self, items):
        ids = [row['variant_id'] for row in items]
        if len(set(ids)) != len(ids):
            raise serializers.ValidationError('Каждый размер должен встречаться только один раз.')
        return items

    def validate_phone(self, value):
        if not re.fullmatch(r'\+?[\d\s()\-]{10,30}', value):
            raise serializers.ValidationError('Укажите телефон из 10–15 цифр.')
        digits = re.sub(r'\D', '', value)
        if not 10 <= len(digits) <= 15:
            raise serializers.ValidationError('Укажите телефон из 10–15 цифр.')
        return value


class PromoSerializer(serializers.ModelSerializer):
    class Meta:
        model = PromoCode
        fields = ['id', 'code', 'kind', 'value', 'starts_at', 'ends_at', 'usage_limit', 'used_count', 'min_total', 'is_active']
        read_only_fields = ['id', 'used_count']

    def validate_code(self, value):
        value = value.strip().upper()
        existing = PromoCode.objects.filter(code=value)
        if self.instance:
            existing = existing.exclude(pk=self.instance.pk)
        if existing.exists():
            raise serializers.ValidationError('Промокод уже существует.')
        return value

    def validate(self, attrs):
        instance = self.instance or PromoCode()
        for field, value in attrs.items():
            setattr(instance, field, value)
        try:
            instance.full_clean()
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.message_dict)
        return attrs


class PromoCheckSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=40)
    subtotal = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=0)


class PromoResultSerializer(serializers.Serializer):
    code = serializers.CharField()
    discount = serializers.DecimalField(max_digits=12, decimal_places=2)
    total = serializers.DecimalField(max_digits=12, decimal_places=2)
    valid = serializers.BooleanField()


class TransitionSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Order.Status.choices)


class ErrorSerializer(serializers.Serializer):
    detail = serializers.CharField()
