from decimal import Decimal
from django.test import TestCase
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group, Permission
from django.contrib.sessions.backends.db import SessionStore
from catalog.models import Category, Brand, Product , ProductVariant
from cart.cart import Cart
from .models import Order
from .services import place_order, cancel_order, transition_order

DETAILS = {'name':'Иван Тестов', 'phone':'+79991234567', 'email':'test@example.com', 'address':'Новосибирск, ул. Учебная, 1', 'comment':''}

class OrderTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.user = User.objects.create_user('buyer', password='StudyPass2026!')
        self.other = User.objects.create_user('other', password='StudyPass2026!')
        self.manager = User.objects.create_user('manager', is_staff=True)
        group = Group.objects.create(name='Менеджеры')
        group.permissions.set(Permission.objects.filter(content_type__app_label__in=['catalog','orders'], codename__startswith=('view_')) | Permission.objects.filter(codename__in=['change_order','change_product']))
        self.manager.groups.add(group)
        category = Category.objects.create(name='Бег', slug='run')
        brand = Brand.objects.create(name='SHIFT')
        self.product = Product.objects.create(name='Кроссовки', slug='shoes', category=category, brand=brand, price=2000, )
        self.item = ProductVariant.objects.create(product=self.product, size='42', stock=5, sku='SHOE-42')
        self.cart = Cart(SessionStore())
        self.cart.add(self.item, 2)
    def test_empty_checkout_shows_required_field_errors(self):
        self.client.force_login(self.user)
        self.client.post(f'/cart/add/{self.item.pk}/', {'quantity': 1})
        response = self.client.post('/orders/checkout/', {})
        self.assertEqual(response.status_code, 200)
        self.assertFormError(response.context['form'], 'name', 'Обязательное поле.')
        self.assertFalse(Order.objects.exists())

    def test_empty_registration_shows_required_field_errors(self):
        response = self.client.post('/accounts/register/', {})
        self.assertEqual(response.status_code, 200)
        self.assertFormError(response.context['form'], 'username', 'Обязательное поле.')

    def test_order_decrements_stock(self):
        order = place_order(self.user, self.cart, DETAILS)
        self.item.refresh_from_db()
        self.assertEqual(self.item.stock, 3)
        self.assertEqual(order.total, Decimal('4000'))
        self.assertEqual(order.items.get().quantity, 2)
    def test_price_is_snapshot(self):
        order = place_order(self.user, self.cart, DETAILS)
        self.product.price = 9000
        self.product.save()
        self.assertEqual(order.items.get().price, Decimal('2000'))
    def test_shortage_rolls_back(self):
        self.item.stock = 1
        self.item.save()
        with self.assertRaises(ValueError):
            place_order(self.user, self.cart, DETAILS)
        self.assertFalse(Order.objects.exists())
        self.item.refresh_from_db()
        self.assertEqual(self.item.stock, 1)
    def test_cancel_restores_once(self):
        order = place_order(self.user, self.cart, DETAILS)
        cancel_order(order, self.user)
        self.item.refresh_from_db()
        self.assertEqual(self.item.stock, 5)
        with self.assertRaises(ValueError):
            cancel_order(order, self.user)
        self.item.refresh_from_db()
        self.assertEqual(self.item.stock, 5)
    def test_cannot_cancel_foreign_order(self):
        order = place_order(self.user, self.cart, DETAILS)
        with self.assertRaises(ValueError):
            cancel_order(order, self.other)
    def test_foreign_order_404(self):
        order = place_order(self.user, self.cart, DETAILS)
        self.client.force_login(self.other)
        self.assertEqual(self.client.get(f'/orders/{order.pk}/').status_code, 404)
        self.assertEqual(self.client.post(f'/orders/{order.pk}/cancel/').status_code, 404)
    def test_checkout_requires_login(self):
        self.assertEqual(self.client.get('/orders/checkout/').status_code, 302)
    def test_own_order_page(self):
        order = place_order(self.user, self.cart, DETAILS)
        self.client.force_login(self.user)
        self.assertContains(self.client.get(f'/orders/{order.pk}/'), 'Кроссовки')
    def test_add_requires_post(self):
        self.assertEqual(self.client.get(f'/cart/add/{self.item.pk}/').status_code, 405)
    def test_cart_cannot_exceed_stock(self):
        with self.assertRaises(ValueError):
            self.cart.add(self.item, 10)
        self.assertEqual(self.cart.count, 2)
    def test_invalid_cart_quantity_no_500(self):
        for quantity in ['-2', 'abc', '0', '999999999999999999999']:
            self.assertEqual(self.client.post(f'/cart/add/{self.item.pk}/', {'quantity': quantity}).status_code, 302)
    def test_login_preserves_cart(self):
        self.client.post(f'/cart/add/{self.item.pk}/', {'quantity': 1})
        self.client.post('/accounts/login/', {'username': 'buyer', 'password': 'StudyPass2026!'})
        self.assertEqual(self.client.session['cart'][str(self.item.pk)], 1)
    def test_hidden_cannot_be_bought(self):
        self.product.is_active = False
        self.product.save()
        with self.assertRaises(ValueError):
            place_order(self.user, self.cart, DETAILS)
    def test_transition_requires_manager(self):
        order = place_order(self.user, self.cart, DETAILS)
        with self.assertRaises(ValueError):
            transition_order(order, 'confirmed', self.user)
    def test_invalid_transition_rejected(self):
        order = place_order(self.user, self.cart, DETAILS)
        with self.assertRaises(ValueError):
            transition_order(order, 'done', self.manager)
        order.refresh_from_db()
        self.assertEqual(order.status, 'new')
    def test_manager_can_process(self):
        order = place_order(self.user, self.cart, DETAILS)
        for target in ['confirmed', 'shipped', 'done']:
            transition_order(order, target, self.manager)
        order.refresh_from_db()
        self.assertEqual(order.status, 'done')
    def test_confirmed_cannot_be_cancelled_by_buyer(self):
        order = place_order(self.user, self.cart, DETAILS)
        transition_order(order, 'confirmed', self.manager)
        with self.assertRaises(ValueError):
            cancel_order(order, self.user)
    def test_checkout_end_to_end(self):
        self.client.force_login(self.user)
        self.client.post(f'/cart/add/{self.item.pk}/', {'quantity': 1})
        response = self.client.post('/orders/checkout/', DETAILS)
        self.assertEqual(response.status_code, 302)
        self.assertEqual(Order.objects.count(), 1)
        self.assertEqual(self.client.session['cart'], {})
    def test_manager_cannot_access_users(self):
        self.client.force_login(self.manager)
        self.assertEqual(self.client.get('/admin/accounts/user/').status_code, 403)
        self.assertEqual(self.client.get('/admin/orders/order/').status_code, 200)
    def test_multi_item_failure_rolls_back_all_stock(self):
        second = ProductVariant.objects.create(product=self.product, size='43', stock=1, sku='SHOE-43')
        self.cart.add(second, 1)
        second.stock = 0
        second.save()
        with self.assertRaises(ValueError):
            place_order(self.user, self.cart, DETAILS)
        self.item.refresh_from_db()
        self.assertEqual(self.item.stock, 5)
        self.assertFalse(Order.objects.exists())
