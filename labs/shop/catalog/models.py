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
    old_price = models.DecimalField('Цена до скидки', max_digits=12, decimal_places=2,
                                    null=True, blank=True, validators=[MinValueValidator(0)])
    image = models.ImageField('Фотография', upload_to='products/', blank=True)
    is_active = models.BooleanField('Показывать на сайте', default=True)
    search_text = models.TextField(editable=False, blank=True)
    created_at = models.DateTimeField('Добавлен', auto_now_add=True)
    stock = models.PositiveIntegerField('Остаток', default=0)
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

