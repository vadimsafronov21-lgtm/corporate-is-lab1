from django.db import models
from django.db.models import Q
from django.core.validators import MinValueValidator
class PromoCode(models.Model):
    class Kind(models.TextChoices):
        PERCENT = 'percent', 'Процент'
        FIXED = 'fixed', 'Сумма в рублях'
    code = models.CharField('Код', max_length=40, unique=True)
    kind = models.CharField('Тип скидки', max_length=10, choices=Kind.choices, default=Kind.PERCENT)
    value = models.DecimalField('Размер скидки', max_digits=10, decimal_places=2, validators=[MinValueValidator(0)])
    starts_at = models.DateTimeField('Начало действия')
    ends_at = models.DateTimeField('Окончание действия')
    usage_limit = models.PositiveIntegerField('Лимит использований', default=100)
    used_count = models.PositiveIntegerField('Использовано', default=0)
    min_total = models.DecimalField('Минимальная сумма', max_digits=12, decimal_places=2, default=0, validators=[MinValueValidator(0)])
    is_active = models.BooleanField('Активен', default=True)
    class Meta:
        verbose_name = 'промокод'
        verbose_name_plural = 'промокоды'
        constraints = [
            models.CheckConstraint(condition=Q(value__gte=0), name='promo_value_nonnegative'),
            models.CheckConstraint(condition=Q(min_total__gte=0), name='promo_min_nonnegative'),
            models.CheckConstraint(condition=Q(ends_at__gt=models.F('starts_at')), name='promo_valid_period'),
            models.CheckConstraint(condition=~Q(kind='percent') | Q(value__lte=100), name='promo_percent_max'),
            models.CheckConstraint(condition=Q(used_count__lte=models.F('usage_limit')), name='promo_usage_limit'),
        ]
    def save(self, *args, **kwargs):
        self.code = self.code.strip().upper()
        super().save(*args, **kwargs)
    def __str__(self):
        return self.code
