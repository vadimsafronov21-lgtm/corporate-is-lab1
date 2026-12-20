from datetime import timedelta
from decimal import Decimal
from django.test import TestCase
from django.utils import timezone
from django.contrib.auth import get_user_model
from django.contrib.sessions.backends.db import SessionStore
from catalog.models import Category, Brand, Product, ProductVariant
from cart.cart import Cart
from orders.models import Order
from orders.services import place_order
from .models import PromoCode
from .services import validate_promo

class PromoTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user('buyer')
        cat = Category.objects.create(name='Бег', slug='run')
        brand = Brand.objects.create(name='SHIFT')
        self.product = Product.objects.create(name='Кроссовки', slug='shoe', price=2000, category=cat, brand=brand)
        self.v42 = ProductVariant.objects.create(product=self.product, size='42', sku='42', stock=5)
        self.v43 = ProductVariant.objects.create(product=self.product, size='43', sku='43', stock=1)
        self.cart = Cart(SessionStore())
        self.cart.add(self.v42, 2)
        now = timezone.now()
        self.promo = PromoCode.objects.create(code='STUDENT10', kind='percent', value=10, starts_at=now-timedelta(days=1), ends_at=now+timedelta(days=1), usage_limit=1, min_total=1000)
        self.details = {'name':'Тест', 'phone':'+79991234567', 'email':'test@example.com', 'address':'Адрес', 'comment':''}
    def test_percent_and_saved_discount(self):
        order = place_order(self.user, self.cart, self.details, 'student10')
        self.assertEqual(order.discount, Decimal('400'))
        self.assertEqual(order.total, Decimal('3600'))
        self.assertEqual(order.promo_code, 'STUDENT10')
        self.promo.refresh_from_db()
        self.assertEqual(self.promo.used_count, 1)
    def test_specific_size_stock(self):
        place_order(self.user, self.cart, self.details)
        self.v42.refresh_from_db()
        self.v43.refresh_from_db()
        self.assertEqual(self.v42.stock, 3)
        self.assertEqual(self.v43.stock, 1)
    def test_exhausted_at_checkout_rolls_back(self):
        self.promo.used_count = 1
        self.promo.save()
        with self.assertRaisesRegex(ValueError, 'исчерпан'):
            place_order(self.user, self.cart, self.details, 'STUDENT10')
        self.v42.refresh_from_db()
        self.assertEqual(self.v42.stock, 5)
        self.assertFalse(Order.objects.exists())
    def test_fixed_discount_capped(self):
        self.promo.kind = 'fixed'
        self.promo.value = 10000
        self.assertEqual(validate_promo(self.promo, Decimal('4000')), Decimal('4000'))
    def test_expired(self):
        self.promo.ends_at = timezone.now()-timedelta(seconds=1)
        with self.assertRaisesRegex(ValueError, 'истёк'):
            validate_promo(self.promo, Decimal('4000'))
    def test_not_started(self):
        self.promo.starts_at = timezone.now()+timedelta(days=1)
        with self.assertRaisesRegex(ValueError, 'не начал'):
            validate_promo(self.promo, Decimal('4000'))
    def test_inactive(self):
        self.promo.is_active = False
        with self.assertRaisesRegex(ValueError, 'отключён'):
            validate_promo(self.promo, Decimal('4000'))
    def test_min_total(self):
        with self.assertRaisesRegex(ValueError, 'Минимальная'):
            validate_promo(self.promo, Decimal('500'))
    def test_unknown_promo_rolls_back(self):
        with self.assertRaisesRegex(ValueError, 'не найден'):
            place_order(self.user, self.cart, self.details, 'MISSING')
        self.v42.refresh_from_db()
        self.assertEqual(self.v42.stock, 5)
    def test_promo_count_unchanged_on_shortage(self):
        self.v42.stock = 0
        self.v42.save()
        with self.assertRaises(ValueError):
            place_order(self.user, self.cart, self.details, 'STUDENT10')
        self.promo.refresh_from_db()
        self.assertEqual(self.promo.used_count, 0)
    def test_out_of_stock_product_not_addable(self):
        self.product.variants.update(stock=0)
        self.assertEqual(self.product.stock, 0)
        self.v42.refresh_from_db()
        with self.assertRaises(ValueError):
            Cart(SessionStore()).add(self.v42)
    def test_size_filter(self):
        response = self.client.get('/', {'size': '42'})
        self.assertContains(response, self.product.name)
        response = self.client.get('/', {'size': '99'})
        self.assertNotContains(response, self.product.name)
    def test_apply_code_stored_in_session(self):
        self.client.post(f'/cart/add/{self.v42.pk}/', {'quantity': 1})
        response = self.client.post('/promo/apply/', {'code':'student10'})
        self.assertEqual(response.status_code, 302)
        self.assertEqual(self.client.session['promo_code'], 'STUDENT10')
        self.assertContains(self.client.get('/cart/'), '1800')
