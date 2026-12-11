from datetime import timedelta
from decimal import Decimal
from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APITestCase
from catalog.models import Brand, Category, Product, ProductVariant
from orders.models import Order
from promotions.models import PromoCode


class PlatformAPITests(APITestCase):
    def setUp(self):
        User = get_user_model()
        self.buyer = User.objects.create_user('buyer', password='StrongPass123!')
        self.other = User.objects.create_user('other', password='StrongPass123!')
        self.manager = User.objects.create_superuser('manager', 'manager@example.com', 'StrongPass123!')
        self.category = Category.objects.create(name='Обувь', slug='shoes')
        self.brand = Brand.objects.create(name='Shift')
        self.product = Product.objects.create(name='Кроссовки БЕГ', slug='run', category=self.category, brand=self.brand, price=1000)
        self.variant = ProductVariant.objects.create(product=self.product, size='42', sku='RUN42', stock=5)
        self.promo = PromoCode.objects.create(code='SAVE10', kind='percent', value=10, starts_at=timezone.now()-timedelta(days=1), ends_at=timezone.now()+timedelta(days=1), min_total=1000, usage_limit=1)

    def login(self, user=None):
        self.client.force_authenticate(user or self.buyer)

    def checkout(self, **extra):
        data = dict(name='Buyer', phone='+79991234567', email='buyer@example.com', address='City Street 1', items=[{'variant_id': self.variant.pk, 'quantity': 2}])
        data.update(extra)
        return self.client.post('/api/orders/', data, format='json')

    def test_anonymous_cannot_order(self):
        self.assertEqual(self.checkout().status_code, 401)

    def test_catalog_unicode_search(self):
        response = self.client.get('/api/catalog/products/?search=бег')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['count'], 1)
        self.assertEqual(response.data['results'][0]['variants'][0]['size'], '42')

    def test_catalog_size_filter(self):
        self.assertEqual(self.client.get('/api/catalog/products/?size=43').data['count'], 0)

    def test_catalog_pagination(self):
        for i in range(10):
            Product.objects.create(name=f'Run{i}', slug=f'run{i}', category=self.category, brand=self.brand, price=i)
        self.assertEqual(len(self.client.get('/api/catalog/products/').data['results']), 8)

    def test_checkout_server_price_and_status(self):
        self.login()
        response = self.checkout(total='1', subtotal='1', status='done', items=[{'variant_id': self.variant.pk, 'quantity': 2, 'price': '1'}])
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(Decimal(response.data['total']), 2000)
        self.assertEqual(response.data['status'], 'new')
        self.variant.refresh_from_db()
        self.assertEqual(self.variant.stock, 3)

    def test_other_order_is_hidden(self):
        self.login()
        pk = self.checkout().data['id']
        self.login(self.other)
        self.assertEqual(self.client.get(f'/api/orders/{pk}/').status_code, 404)
        self.assertEqual(self.client.post(f'/api/orders/{pk}/cancel/').status_code, 404)

    def test_buyer_cannot_access_staff(self):
        self.login()
        for path in ['orders', 'products', 'promos']:
            self.assertEqual(self.client.get(f'/api/staff/{path}/').status_code, 403)

    def test_staff_without_group_is_not_manager(self):
        self.buyer.is_staff = True
        self.buyer.save()
        self.login()
        self.assertEqual(self.client.get('/api/staff/orders/').status_code, 403)

    def test_size_stock_atomic_rollback(self):
        self.login()
        second = ProductVariant.objects.create(product=self.product, size='43', sku='RUN43', stock=0)
        response = self.checkout(items=[{'variant_id': self.variant.pk, 'quantity': 1}, {'variant_id': second.pk, 'quantity': 1}])
        self.assertEqual(response.status_code, 400)
        self.variant.refresh_from_db()
        self.assertEqual(self.variant.stock, 5)
        self.assertFalse(Order.objects.exists())

    def test_missing_size_rejected(self):
        self.login()
        self.assertEqual(self.checkout(items=[{'product_id': self.product.pk, 'quantity': 1}]).status_code, 400)

    def test_invalid_quantity_rejected(self):
        self.login()
        for quantity in [0, -1, 1.5]:
            self.assertEqual(self.checkout(items=[{'variant_id': self.variant.pk, 'quantity': quantity}]).status_code, 400)

    def test_cancel_restores_stock_only_once(self):
        self.login()
        pk = self.checkout().data['id']
        self.assertEqual(self.client.post(f'/api/orders/{pk}/cancel/').status_code, 200)
        self.assertEqual(self.client.post(f'/api/orders/{pk}/cancel/').status_code, 400)
        self.variant.refresh_from_db()
        self.assertEqual(self.variant.stock, 5)

    def test_invalid_transition_does_not_change_order(self):
        self.login()
        pk = self.checkout().data['id']
        self.login(self.manager)
        self.assertEqual(self.client.post(f'/api/staff/orders/{pk}/transition/', {'status': 'done'}).status_code, 400)
        self.assertEqual(Order.objects.get(pk=pk).status, 'new')

    def test_promo_check_and_usage_limit(self):
        self.login()
        self.assertEqual(self.client.post('/api/promo/check/', {'code': 'save10', 'subtotal': '2000'}).data['discount'], '200.00')
        self.assertEqual(self.checkout(promo_code='save10').status_code, 201)
        self.assertEqual(self.checkout(promo_code='save10').status_code, 400)
        self.variant.refresh_from_db()
        self.assertEqual(self.variant.stock, 3)

    def test_guest_promo_preview_does_not_consume_usage_or_unlock_orders(self):
        response = self.client.post('/api/promo/check/', {'code':'save10','subtotal':'2000'})
        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(response.data, {'code':'SAVE10','discount':'200.00','total':'1800.00','valid':True})
        self.promo.refresh_from_db()
        self.assertEqual(self.promo.used_count, 0)
        self.assertEqual(self.checkout().status_code, 401)
        self.assertEqual(self.client.get('/api/staff/promos/').status_code, 401)

    def test_guest_promo_preview_explains_invalid_code(self):
        response = self.client.post('/api/promo/check/', {'code':'UNKNOWN','subtotal':'2000'})
        self.assertEqual(response.status_code, 400)
        self.assertIn('detail', response.data)

    def test_promo_minimum_recomputed_from_database(self):
        self.login()
        self.promo.min_total = 3000
        self.promo.save()
        self.assertEqual(self.checkout(promo_code='SAVE10', subtotal='99999').status_code, 400)
        self.variant.refresh_from_db()
        self.assertEqual(self.variant.stock, 5)

    def test_expired_promo_rejected(self):
        self.login()
        self.promo.starts_at = timezone.now()-timedelta(days=2)
        self.promo.ends_at = timezone.now()-timedelta(days=1)
        self.promo.save()
        self.assertEqual(self.client.post('/api/promo/check/', {'code':'SAVE10','subtotal':'2000'}).status_code, 400)

    def test_manager_create_product_and_size(self):
        self.login(self.manager)
        response = self.client.post('/api/staff/products/', {'name':'Shirt','slug':'shirt','category':self.category.pk,'brand':self.brand.pk,'price':'500'}, format='multipart')
        self.assertEqual(response.status_code, 201, response.data)
        self.assertEqual(self.client.post('/api/staff/variants/', {'product':response.data['id'],'size':'M','stock':3}).status_code, 201)

    def test_bad_promo_creation_returns_validation(self):
        self.login(self.manager)
        response = self.client.post('/api/staff/promos/', {'code':'BAD','kind':'percent','value':101,'starts_at':timezone.now().isoformat(),'ends_at':(timezone.now()-timedelta(days=1)).isoformat()})
        self.assertEqual(response.status_code, 400)

    def test_registration_cannot_grant_role(self):
        response = self.client.post('/api/auth/register/', {'username':'newbie','password':'StrongUniquePass123!','is_staff':True,'is_superuser':True})
        self.assertEqual(response.status_code, 201, response.data)
        user = get_user_model().objects.get(username='newbie')
        self.assertFalse(user.is_staff)
        self.assertFalse(user.is_superuser)

    def test_jwt_login_refresh_and_profile(self):
        response = self.client.post('/api/auth/token/', {'username':'buyer','password':'StrongPass123!'})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(self.client.post('/api/auth/token/refresh/', {'refresh':response.data['refresh']}).status_code, 200)
        self.client.credentials(HTTP_AUTHORIZATION='Bearer '+response.data['access'])
        self.assertEqual(self.client.get('/api/auth/me/').data['is_manager'], False)

    def test_openapi_documents_routes(self):
        response = self.client.get('/api/schema/?format=json')
        self.assertEqual(response.status_code, 200)
        self.assertIn('/api/staff/products/', response.data['paths'])

    def test_duplicate_size_lines_rejected(self):
        self.login()
        response = self.checkout(items=[{'variant_id':self.variant.pk,'quantity':1}, {'variant_id':self.variant.pk,'quantity':1}])
        self.assertEqual(response.status_code, 400)
        self.assertFalse(Order.objects.exists())

    def test_order_decimal_overflow_rolls_back(self):
        self.login()
        self.product.price = Decimal('9999999999.99')
        self.product.save()
        response = self.checkout()
        self.assertEqual(response.status_code, 400)
        self.variant.refresh_from_db()
        self.assertEqual(self.variant.stock, 5)
        self.assertFalse(Order.objects.exists())

    def test_negative_variant_stock_rejected(self):
        self.login(self.manager)
        response = self.client.patch(f'/api/staff/variants/{self.variant.pk}/', {'stock':-1}, format='json')
        self.assertEqual(response.status_code, 400)

    def test_manager_can_transition_and_customer_cannot_cancel_confirmed(self):
        self.login()
        pk = self.checkout().data['id']
        self.login(self.manager)
        response = self.client.post(f'/api/staff/orders/{pk}/transition/', {'status':'confirmed'})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['allowed_transitions'], ['shipped','cancelled'])
        self.login()
        self.assertEqual(self.client.post(f'/api/orders/{pk}/cancel/').status_code, 400)

    def test_deactivated_promo_is_invalid(self):
        self.login(self.manager)
        self.assertEqual(self.client.patch(f'/api/staff/promos/{self.promo.pk}/', {'is_active':False}, format='json').status_code, 200)
        self.login()
        self.assertEqual(self.checkout(promo_code='SAVE10').status_code, 400)

    def test_inactive_product_not_purchasable(self):
        self.login()
        self.product.is_active = False
        self.product.save()
        self.assertEqual(self.checkout().status_code, 400)
        self.assertEqual(self.client.get(f'/api/catalog/products/{self.product.pk}/').status_code, 404)

    def test_photo_upload_is_returned_in_catalog(self):
        import tempfile
        from io import BytesIO
        from PIL import Image
        from django.core.files.uploadedfile import SimpleUploadedFile
        from django.test import override_settings
        self.login(self.manager)
        image = BytesIO()
        Image.new('RGB', (12,12), 'red').save(image, format='PNG')
        with tempfile.TemporaryDirectory() as media, override_settings(MEDIA_ROOT=media):
            response = self.client.patch(f'/api/staff/products/{self.product.pk}/', {'image':SimpleUploadedFile('shoe.png', image.getvalue(), content_type='image/png')}, format='multipart')
            self.assertEqual(response.status_code, 200)
            self.assertIn('/media/products/', response.data['image'])

    def test_duplicate_variant_and_negative_price_return_400(self):
        self.login(self.manager)
        self.assertEqual(self.client.post('/api/staff/variants/', {'product':self.product.pk,'size':'42','stock':1}).status_code, 400)
        self.assertEqual(self.client.patch(f'/api/staff/products/{self.product.pk}/', {'price':'-1'}, format='json').status_code, 400)

    def test_openapi_russian_descriptions_and_checkout_example(self):
        schema = self.client.get('/api/schema/?format=json').data
        for path, operations in schema['paths'].items():
            for method, operation in operations.items():
                if method in ['get','post','patch']:
                    self.assertRegex(operation.get('description',''), '[А-Яа-я]', path)
        checkout = schema['paths']['/api/orders/']['post']['requestBody']['content']['application/json']
        self.assertIn('examples', checkout)
