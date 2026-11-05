from django.conf import settings
from django.db import models
from django.db.models import Q

class Order(models.Model):
    class Status(models.TextChoices):
        NEW = 'new', 'Новый'
        CONFIRMED = 'confirmed', 'Подтверждён'
        SHIPPED = 'shipped', 'Отправлен'
        DONE = 'done', 'Выполнен'
        CANCELLED = 'cancelled', 'Отменён'
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name='orders', verbose_name='Покупатель')
    name = models.CharField('Получатель', max_length=150)
    phone = models.CharField('Телефон', max_length=30)
    email = models.EmailField('Почта')
    address = models.CharField('Адрес доставки', max_length=300)
    comment = models.TextField('Комментарий', blank=True)
    status = models.CharField('Статус', max_length=20, choices=Status.choices, default=Status.NEW)
    subtotal = models.DecimalField('Сумма товаров', max_digits=12, decimal_places=2)
    discount = models.DecimalField('Скидка', max_digits=12, decimal_places=2, default=0)
    promo_code = models.CharField('Промокод', max_length=40, blank=True)
    total = models.DecimalField('К оплате', max_digits=12, decimal_places=2)
    created_at = models.DateTimeField('Создан', auto_now_add=True)
    class Meta:
        ordering = ['-created_at', '-pk']
        verbose_name = 'заказ'
        verbose_name_plural = 'заказы'
        constraints = [models.CheckConstraint(condition=Q(total__gte=0), name='order_total_nonnegative')]
    def __str__(self):
        return f'Заказ №{self.pk}'

class OrderItem(models.Model):
    order = models.ForeignKey(Order, related_name='items', on_delete=models.CASCADE, verbose_name='Заказ')
    product = models.ForeignKey('catalog.Product', on_delete=models.PROTECT, verbose_name='Товар')
    variant = models.ForeignKey('catalog.ProductVariant', on_delete=models.PROTECT, verbose_name='Размер')
    name = models.CharField('Название на момент покупки', max_length=240)
    price = models.DecimalField('Цена на момент покупки', max_digits=12, decimal_places=2)
    quantity = models.PositiveIntegerField('Количество')
    class Meta:
        verbose_name = 'позиция заказа'
        verbose_name_plural = 'позиции заказа'
        constraints = [models.CheckConstraint(condition=Q(quantity__gt=0), name='order_item_positive_quantity')]
    @property
    def line_total(self):
        return self.price * self.quantity
    def __str__(self):
        return self.name
