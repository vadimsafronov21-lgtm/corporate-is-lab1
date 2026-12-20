from decimal import Decimal, ROUND_HALF_UP
from django.utils import timezone
from .models import PromoCode
def validate_promo(promo, total):
    now = timezone.now()
    if not promo.is_active:
        raise ValueError('Промокод отключён.')
    if now < promo.starts_at:
        raise ValueError('Промокод ещё не начал действовать.')
    if now >= promo.ends_at:
        raise ValueError('Срок действия промокода истёк.')
    if promo.used_count >= promo.usage_limit:
        raise ValueError('Лимит использований промокода исчерпан.')
    if total < promo.min_total:
        raise ValueError(f'Минимальная сумма для промокода: {promo.min_total} ₽.')
    raw = total * promo.value / 100 if promo.kind == 'percent' else promo.value
    return min(total, raw).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
def preview_discount(code, total):
    if not code:
        return Decimal('0.00'), ''
    promo = PromoCode.objects.filter(code=code.strip().upper()).first()
    if not promo:
        return Decimal('0.00'), 'Промокод не найден.'
    try:
        return validate_promo(promo, total), ''
    except ValueError as error:
        return Decimal('0.00'), str(error)
