import re

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from catalog.models import Category, Product
from orders.models import Order, OrderItem


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = get_user_model()
        fields = ['id', 'username', 'email', 'first_name', 'last_name']
        read_only_fields = ['id', 'username']
        extra_kwargs = {'email': {'required': True, 'allow_blank': False}}


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    class Meta:
        model = get_user_model()
        fields = ['id', 'username', 'password', 'email', 'first_name', 'last_name']
        read_only_fields = ['id']
        extra_kwargs = {'email': {'required': True, 'allow_blank': False}}

    def validate(self, attrs):
        user = get_user_model()(**{key: value for key, value in attrs.items() if key != 'password'})
        try:
            validate_password(attrs['password'], user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({'password': exc.messages}) from exc
        return attrs

    def create(self, validated_data):
        return get_user_model().objects.create_user(**validated_data)


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ['id', 'name', 'slug']


class ProductSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True)

    class Meta:
        model = Product
        fields = ['id', 'name', 'slug', 'description', 'price', 'old_price', 'stock', 'image',
                  'category', 'category_name']


class OrderItemSerializer(serializers.ModelSerializer):
    product_id = serializers.IntegerField(read_only=True)
    line_total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = OrderItem
        fields = ['id', 'product_id', 'name', 'price', 'quantity', 'line_total']


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = Order
        fields = ['id', 'status', 'status_display', 'name', 'phone', 'email', 'address',
                  'comment', 'subtotal', 'discount', 'total', 'promo_code', 'created_at', 'items']
        read_only_fields = fields


class CheckoutItemSerializer(serializers.Serializer):
    product_id = serializers.IntegerField(min_value=1)
    quantity = serializers.IntegerField(min_value=1, max_value=1000000)


class CheckoutSerializer(serializers.Serializer):
    name = serializers.CharField(min_length=2, max_length=150)
    phone = serializers.CharField(max_length=30)
    email = serializers.EmailField()
    address = serializers.CharField(max_length=300)
    comment = serializers.CharField(required=False, allow_blank=True, default='', max_length=5000)
    promo_code = serializers.CharField(required=False, allow_blank=True, default='', max_length=40)
    items = CheckoutItemSerializer(many=True, allow_empty=False)

    def validate_phone(self, value):
        if not 10 <= len(re.sub(r'\D', '', value)) <= 15:
            raise serializers.ValidationError('Укажите телефон: от 10 до 15 цифр.')
        return value

    def validate_promo_code(self, value):
        code = value.strip().upper()
        if code and code != 'STUDENT10':
            raise serializers.ValidationError('Промокод не найден.')
        return code

    def validate_items(self, value):
        ids = [item['product_id'] for item in value]
        if len(ids) != len(set(ids)):
            raise serializers.ValidationError('Один товар не должен повторяться в заказе.')
        return value
