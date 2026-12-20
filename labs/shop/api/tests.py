from decimal import Decimal

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from catalog.models import Brand, Category, Product
from orders.models import Order


class ShopAPITests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.user = get_user_model().objects.create_user('buyer', password='StudyPass2026!')
        cls.other = get_user_model().objects.create_user('other', password='StudyPass2026!')
        cls.category = Category.objects.create(name='Бег', slug='run')
        cls.brand = Brand.objects.create(name='SHIFT')
        cls.product = Product.objects.create(
            name='КРОССОВКИ', slug='shoes', description='Для утреннего бега',
            category=cls.category, brand=cls.brand, price='2000.00', stock=5)
        cls.hidden = Product.objects.create(
            name='Скрытый', slug='hidden', category=cls.category, brand=cls.brand,
            price='100.00', stock=5, is_active=False)

    def setUp(self):
        self.api = APIClient()

    def payload(self, **overrides):
        return {'name': 'Иван Тестов', 'phone': '+79991234567', 'email': 'test@example.com',
                'address': 'Самовывоз', 'comment': '',
                'items': [{'product_id': self.product.pk, 'quantity': 2}], **overrides}

    def create_order(self, **overrides):
        self.api.force_authenticate(self.user)
        return self.api.post('/api/orders/', self.payload(**overrides), format='json')

    def test_public_catalog_excludes_hidden_products(self):
        response = self.api.get('/api/catalog/products/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['count'], 1)
        self.assertEqual(response.data['total_count'], 1)
        self.assertEqual(response.data['available_count'], 1)
        self.assertEqual(response.data['results'][0]['category_name'], 'Бег')
        self.assertEqual(response.data['results'][0]['price'], '2000.00')
        self.assertEqual(self.api.get(f'/api/catalog/products/{self.hidden.pk}/').status_code, 404)

    def test_catalog_paginates_eight_products(self):
        for i in range(9):
            Product.objects.create(name=f'Товар {i}', slug=f'p-{i}', category=self.category,
                                   brand=self.brand, price=i, stock=i)
        first = self.api.get('/api/catalog/products/', {'ordering': 'price'})
        self.assertEqual(len(first.data['results']), 8)
        self.assertEqual(first.data['count'], 10)
        second = self.api.get('/api/catalog/products/', {'page': 2})
        self.assertEqual(len(second.data['results']), 2)
        self.assertIsNotNone(second.data['previous'])

    def test_catalog_preserves_optional_old_price_for_sale_badges(self):
        response = self.api.get(f'/api/catalog/products/{self.product.pk}/')
        self.assertIn('old_price', response.data)
        self.assertIsNone(response.data['old_price'])
        self.product.old_price = Decimal('2500.00')
        self.product.save()
        response = self.api.get(f'/api/catalog/products/{self.product.pk}/')
        self.assertEqual(response.data['old_price'], '2500.00')

    def test_cyrillic_search_name_and_description(self):
        for term in ['кРОССОВКИ', 'УТРЕННЕГО']:
            response = self.api.get('/api/catalog/products/', {'search': term})
            self.assertEqual(response.data['count'], 1)

    def test_catalog_totals_are_not_changed_by_filtering(self):
        Product.objects.create(name='Нет в наличии', slug='empty', category=self.category,
                               brand=self.brand, price=100, stock=0)
        response = self.api.get('/api/catalog/products/', {'search': 'кроссовки'})
        self.assertEqual(response.data['count'], 1)
        self.assertEqual(response.data['total_count'], 2)
        self.assertEqual(response.data['available_count'], 1)

    def test_categories_and_stock_filters(self):
        self.assertEqual(self.api.get('/api/catalog/categories/').data[0]['id'], self.category.pk)
        self.assertEqual(self.api.get('/api/catalog/products/', {'category': self.category.pk}).data['count'], 1)
        self.assertEqual(self.api.get('/api/catalog/products/', {'category': 'invalid'}).data['count'], 0)
        self.product.stock = 0
        self.product.save()
        self.assertEqual(self.api.get('/api/catalog/products/', {'in_stock': 'true'}).data['count'], 0)

    def test_invalid_pages_have_safe_response(self):
        for page in ['abc', '-1', '999999']:
            self.assertIn(self.api.get('/api/catalog/products/', {'page': page}).status_code, [200, 404])

    def test_token_login_refresh_and_authenticated_me(self):
        response = self.api.post('/api/auth/token/', {'username': 'buyer', 'password': 'StudyPass2026!'})
        self.assertEqual(response.status_code, 200)
        self.api.credentials(HTTP_AUTHORIZATION=f'Bearer {response.data["access"]}')
        self.assertEqual(self.api.get('/api/auth/me/').data['username'], 'buyer')
        refreshed = self.api.post('/api/auth/token/refresh/', {'refresh': response.data['refresh']})
        self.assertEqual(refreshed.status_code, 200)

    def test_private_endpoints_require_login(self):
        for url in ['/api/auth/me/', '/api/orders/']:
            self.assertEqual(self.api.get(url).status_code, 401)
        self.assertEqual(self.api.post('/api/orders/', self.payload(), format='json').status_code, 401)

    def test_cors_allows_only_configured_frontend(self):
        allowed = self.api.get('/api/catalog/products/', HTTP_ORIGIN='http://localhost:5173')
        self.assertEqual(allowed['Access-Control-Allow-Origin'], 'http://localhost:5173')
        denied = self.api.get('/api/catalog/products/', HTTP_ORIGIN='https://untrusted.example')
        self.assertNotIn('Access-Control-Allow-Origin', denied)

    def test_register_hashes_password_and_validates_fields(self):
        response = self.api.post('/api/auth/register/', {
            'username': 'newbuyer', 'password': 'StudyPass2026!', 'email': 'new@example.com',
            'first_name': 'Денис', 'is_staff': True}, format='json')
        self.assertEqual(response.status_code, 201)
        user = get_user_model().objects.get(username='newbuyer')
        self.assertTrue(user.check_password('StudyPass2026!'))
        self.assertFalse(user.is_staff)
        self.assertNotIn('password', response.data)
        bad = self.api.post('/api/auth/register/', {'username': 'other', 'password': '123', 'email': 'bad'})
        self.assertEqual(bad.status_code, 400)
        self.assertIn('email', bad.data)

    def test_weak_registration_password_rejected(self):
        response = self.api.post('/api/auth/register/', {'username': 'fresh', 'password': '123', 'email': 'a@example.com'})
        self.assertEqual(response.status_code, 400)
        self.assertIn('password', response.data)

    def test_update_profile_cannot_change_username_or_privileges(self):
        self.api.force_authenticate(self.user)
        response = self.api.patch('/api/auth/me/', {
            'first_name': 'Денис', 'last_name': 'Сафронов', 'email': 'denis@example.com',
            'username': 'hacked', 'is_superuser': True}, format='json')
        self.assertEqual(response.status_code, 200)
        self.user.refresh_from_db()
        self.assertEqual(self.user.first_name, 'Денис')
        self.assertEqual(self.user.username, 'buyer')
        self.assertFalse(self.user.is_superuser)

    def test_order_uses_server_price_and_decrements_stock(self):
        response = self.create_order(total='1', items=[{'product_id': self.product.pk, 'quantity': 2, 'price': '0.01'}])
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(Decimal(response.data['total']), Decimal('4000'))
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 3)
        self.assertEqual(response.data['items'][0]['product_id'], self.product.pk)
        self.assertEqual(Decimal(response.data['items'][0]['line_total']), Decimal('4000'))

    def test_discount_computed_on_server(self):
        response = self.create_order(promo_code='student10')
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(Decimal(response.data['total']), Decimal('3600'))
        self.assertEqual(response.data['promo_code'], 'STUDENT10')

    def test_unknown_promo_returns_field_error_without_stock_change(self):
        response = self.create_order(promo_code='INVALID')
        self.assertEqual(response.status_code, 400)
        self.assertIn('promo_code', response.data)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 5)

    def test_invalid_order_fields(self):
        response = self.create_order(name='', phone='abc', email='bad', address='')
        self.assertEqual(response.status_code, 400)
        for field in ['name', 'phone', 'email', 'address']:
            self.assertIn(field, response.data)
        self.assertFalse(Order.objects.exists())

    def test_empty_or_nonpositive_order_items_rejected(self):
        for items in [[], [{'product_id': self.product.pk, 'quantity': 0}],
                      [{'product_id': self.product.pk, 'quantity': -1}],
                      [{'product_id': self.product.pk, 'quantity': 1.5}]]:
            self.assertEqual(self.create_order(items=items).status_code, 400)
        self.assertFalse(Order.objects.exists())

    def test_duplicate_order_items_rejected(self):
        response = self.create_order(items=[{'product_id': self.product.pk, 'quantity': 1}] * 2)
        self.assertEqual(response.status_code, 400)
        self.assertFalse(Order.objects.exists())

    def test_missing_or_hidden_order_product_rejected(self):
        for pk in [999999, self.hidden.pk]:
            response = self.create_order(items=[{'product_id': pk, 'quantity': 1}])
            self.assertEqual(response.status_code, 400)
        self.assertFalse(Order.objects.exists())

    def test_multi_item_shortage_rolls_back(self):
        second = Product.objects.create(name='Шорты', slug='shorts', category=self.category,
                                        brand=self.brand, price=100, stock=0)
        response = self.create_order(items=[{'product_id': self.product.pk, 'quantity': 1},
                                           {'product_id': second.pk, 'quantity': 1}])
        self.assertEqual(response.status_code, 400)
        self.assertFalse(Order.objects.exists())
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 5)

    def test_order_over_decimal_limit_does_not_commit_or_break_history(self):
        self.product.price = Decimal('10000.00')
        self.product.stock = 1000000
        self.product.save()
        response = self.create_order(items=[{'product_id': self.product.pk, 'quantity': 1000000}])
        self.assertEqual(response.status_code, 400)
        self.assertFalse(Order.objects.exists())
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 1000000)
        self.assertEqual(self.api.get('/api/orders/').status_code, 200)

    def test_order_history_and_details_are_private(self):
        order_id = self.create_order().data['id']
        self.assertEqual(self.api.get(f'/api/orders/{order_id}/').status_code, 200)
        self.api.force_authenticate(self.other)
        self.assertEqual(self.api.get('/api/orders/').data, [])
        self.assertEqual(self.api.get(f'/api/orders/{order_id}/').status_code, 404)
        self.assertEqual(self.api.post(f'/api/orders/{order_id}/cancel/').status_code, 404)

    def test_cancel_restores_stock_only_once(self):
        order_id = self.create_order().data['id']
        response = self.api.post(f'/api/orders/{order_id}/cancel/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['status'], 'cancelled')
        self.assertEqual(self.api.post(f'/api/orders/{order_id}/cancel/').status_code, 400)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 5)

    def test_confirmed_order_cannot_be_cancelled(self):
        order_id = self.create_order().data['id']
        Order.objects.filter(pk=order_id).update(status='confirmed')
        self.assertEqual(self.api.post(f'/api/orders/{order_id}/cancel/').status_code, 400)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock, 3)

    def test_orders_cannot_be_changed_with_patch_or_deleted(self):
        order_id = self.create_order().data['id']
        self.assertEqual(self.api.patch(f'/api/orders/{order_id}/', {'status': 'done'}).status_code, 405)
        self.assertEqual(self.api.delete(f'/api/orders/{order_id}/').status_code, 405)
