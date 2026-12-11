from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import Q, Sum
from django.urls import reverse

class Category(models.Model):
    name = models.CharField('Название', max_length=100, unique=True)
    slug = models.SlugField('Адрес', unique=True)
    class Meta:
        ordering = ['name']
        verbose_name = 'категория'
        verbose_name_plural = 'категории'
    def __str__(self):
        return self.name

class Brand(models.Model):
    name = models.CharField('Бренд', max_length=100, unique=True)
    class Meta:
        ordering = ['name']
        verbose_name = 'бренд'
        verbose_name_plural = 'бренды'
    def __str__(self):
        return self.name

class Product(models.Model):
    category = models.ForeignKey(Category, verbose_name='Категория', on_delete=models.PROTECT, related_name='products')
    brand = models.ForeignKey(Brand, verbose_name='Бренд', on_delete=models.PROTECT, related_name='products')
    name = models.CharField('Название', max_length=200)
    slug = models.SlugField('Адрес', unique=True)
    description = models.TextField('Описание', blank=True)
    price = models.DecimalField('Цена', max_digits=12, decimal_places=2, validators=[MinValueValidator(0)])
    image = models.ImageField('Фотография', upload_to='products/', blank=True)
    is_active = models.BooleanField('Показывать на сайте', default=True)
    search_text = models.TextField(editable=False, blank=True)
    created_at = models.DateTimeField('Добавлен', auto_now_add=True)

    class Meta:
        ordering = ['-created_at', '-pk']
        verbose_name = 'товар'
        verbose_name_plural = 'товары'
        constraints = [models.CheckConstraint(condition=Q(price__gte=0), name='product_price_nonnegative')]
    def __str__(self):
        return self.name
    def save(self, *args, **kwargs):
        self.search_text = (self.name + ' ' + self.description).casefold()
        if kwargs.get('update_fields') is not None:
            kwargs['update_fields'] = set(kwargs['update_fields']) | {'search_text'}
        super().save(*args, **kwargs)
    def get_absolute_url(self):
        return reverse('catalog:product_detail', args=[self.slug])
    @property
    def stock(self):
        return self.variants.aggregate(total=Sum('stock'))['total'] or 0


class ProductVariant(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='variants', verbose_name='Товар')
    size = models.CharField('Размер', max_length=20)
    sku = models.CharField('Артикул', max_length=60, unique=True)
    stock = models.PositiveIntegerField('Остаток', default=0)
    class Meta:
        ordering = ['size']
        verbose_name = 'размер товара'
        verbose_name_plural = 'размеры товаров'
        constraints = [models.UniqueConstraint(fields=['product', 'size'], name='unique_product_size')]
    def __str__(self):
        return f'{self.product.name} / {self.size}'
