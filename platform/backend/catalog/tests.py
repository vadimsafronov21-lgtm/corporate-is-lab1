from decimal import Decimal
from tempfile import TemporaryDirectory
from django.test import TestCase, override_settings
from django.core.management import call_command
from django.db import IntegrityError, transaction
from .models import Category, Brand, Product , ProductVariant

class CatalogTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.category = Category.objects.create(name='Бег', slug='run')
        cls.other_category = Category.objects.create(name='Другое', slug='other')
        cls.brand = Brand.objects.create(name='SHIFT')
        cls.product = Product.objects.create(name='Кроссовки для БЕГА', slug='shoes', category=cls.category, brand=cls.brand, price=2500, )
        cls.hidden = Product.objects.create(name='Скрытый товар', slug='hidden', category=cls.category, brand=cls.brand, price=100, is_active=False, )
        cls.other = Product.objects.create(name='Шорты', slug='shorts', category=cls.other_category, brand=cls.brand, price=1000, )
        cls.variant = ProductVariant.objects.create(product=cls.product, size='42', stock=5, sku='SHOE-42')
    def test_catalog_hides_inactive(self):
        response = self.client.get('/')
        self.assertContains(response, self.product.name)
        self.assertNotContains(response, self.hidden.name)
    def test_hidden_detail_404(self):
        self.assertEqual(self.client.get('/product/hidden/').status_code, 404)
    def test_category(self):
        response = self.client.get('/category/run/')
        self.assertContains(response, self.product.name)
        self.assertNotContains(response, self.other.name)
    def test_cyrillic_search_casefold(self):
        response = self.client.get('/', {'q': 'кРОССОВКИ'})
        self.assertEqual(list(response.context['page_obj']), [self.product])
    def test_sort_price(self):
        response = self.client.get('/', {'sort': 'price'})
        self.assertEqual(list(response.context['page_obj']), [self.other, self.product])
    def test_negative_price_constraint(self):
        with self.assertRaises(IntegrityError), transaction.atomic():
            Product.objects.filter(pk=self.product.pk).update(price=Decimal('-1'))
    def test_invalid_filter_no_500(self):
        self.assertEqual(self.client.get('/', {'category': 'nonsense', 'page': 'bad', 'sort': 'bad'}).status_code, 200)
    def test_seed_idempotent(self):
        with TemporaryDirectory() as media, override_settings(MEDIA_ROOT=media):
            call_command('seed_demo', verbosity=0)
            count = Product.objects.count()
            call_command('seed_demo', verbosity=0)
            self.assertEqual(Product.objects.count(), count)
            self.assertGreaterEqual(count, 20)
    def test_pagination_preserves_search(self):
        for i in range(12):
            Product.objects.create(name=f'Бег {i}', slug=f'run-{i}', category=self.category, brand=self.brand, price=1000, )
        response = self.client.get('/', {'q': 'бег', 'sort': 'price', 'page': 2})
        self.assertEqual(response.context['page_obj'].number, 2)
        self.assertIn('sort=price', response.context['query_string'])
        self.assertNotIn('page=', response.context['query_string'])
