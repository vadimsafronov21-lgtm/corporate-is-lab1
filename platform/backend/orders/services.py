from decimal import Decimal
from django.db import transaction
from django.db.models import F
from catalog.models import ProductVariant
from .models import Order, OrderItem
from promotions.models import PromoCode
from promotions.services import validate_promo

@transaction.atomic
def place_order(user, cart, details, code=''):
    if not user.is_authenticated:
        raise ValueError('Для оформления войдите в систему.')
    rows = cart.rows
    if not rows or len(rows) != len(cart.data):
        raise ValueError('Корзина пуста или содержит удалённые товары. Проверьте её.')
    subtotal = Decimal('0.00')
    checked = []
    for row in rows:
        item = ProductVariant.objects.select_for_update().select_related('product').get(pk=row['item'].pk)
        product = item.product
        quantity = row['quantity']
        if not product.is_active or quantity < 1 or quantity > item.stock:
            raise ValueError(f'Недостаточно товара «{product.name}» в наличии.')
        # Conditional UPDATE prevents overselling even when select_for_update is a no-op in SQLite.
        changed = ProductVariant.objects.filter(pk=item.pk, stock__gte=quantity).update(stock=F('stock') - quantity)
        if changed != 1:
            raise ValueError(f'Остаток товара «{product.name}» изменился. Обновите корзину.')
        subtotal += product.price * quantity
        if subtotal > Decimal('9999999999.99'):
            raise ValueError('Сумма заказа превышает допустимый предел 9 999 999 999,99 ₽.')
        checked.append((item, product, quantity))
    discount = Decimal('0.00')
    normalized_code = ''
    if code:
        normalized_code = code.strip().upper()
        promo = PromoCode.objects.select_for_update().filter(code=normalized_code).first()
        if not promo:
            raise ValueError('Промокод не найден.')
        discount = validate_promo(promo, subtotal)
        if PromoCode.objects.filter(pk=promo.pk, used_count__lt=F('usage_limit')).update(used_count=F('used_count') + 1) != 1:
            raise ValueError('Лимит использований промокода исчерпан.')
    order = Order.objects.create(user=user, subtotal=subtotal, discount=discount, total=subtotal-discount, promo_code=normalized_code, **details)
    for item, product, quantity in checked:
        OrderItem.objects.create(order=order, product=product, variant=item, name=f'{product.name} / {item.size}', price=product.price, quantity=quantity)
    return order

@transaction.atomic
def cancel_order(order, user, manager=False):
    order = Order.objects.select_for_update().get(pk=order.pk)
    allowed_manager = manager and (user.is_superuser or (user.is_staff and user.groups.filter(name='Менеджеры').exists() and user.has_perm('orders.change_order')))
    if order.user_id != user.pk and not allowed_manager:
        raise ValueError('Нет прав для отмены заказа.')
    allowed = [state for state, targets in STATUS_TRANSITIONS.items() if Order.Status.CANCELLED in targets] if allowed_manager else [Order.Status.NEW]
    if order.status not in allowed:
        raise ValueError('Этот заказ уже нельзя отменить.')
    changed = Order.objects.filter(pk=order.pk, status=order.status).update(status=Order.Status.CANCELLED)
    if changed != 1:
        raise ValueError('Статус заказа изменился. Обновите страницу.')
    for line in order.items.all():
        ProductVariant.objects.filter(pk=line.variant_id).update(stock=F('stock') + line.quantity)
    order.status = Order.Status.CANCELLED
    return order

def transition_order(order, target, user):
    if not (user.is_superuser or (user.is_staff and user.groups.filter(name='Менеджеры').exists() and user.has_perm('orders.change_order'))):
        raise ValueError('Требуются права менеджера.')
    order.refresh_from_db()
    if target not in STATUS_TRANSITIONS.get(order.status, ()) or target == Order.Status.CANCELLED:
        raise ValueError('Недопустимый переход статуса.')
    if Order.objects.filter(pk=order.pk, status=order.status).update(status=target) != 1:
        raise ValueError('Статус изменился. Обновите страницу.')


STATUS_TRANSITIONS = {
    Order.Status.NEW: (Order.Status.CONFIRMED, Order.Status.CANCELLED),
    Order.Status.CONFIRMED: (Order.Status.SHIPPED, Order.Status.CANCELLED),
    Order.Status.SHIPPED: (Order.Status.DONE,),
}

def allowed_transitions(order, user):
    manager = user.is_superuser or (user.is_staff and user.groups.filter(name='Менеджеры').exists() and user.has_perm('orders.change_order'))
    if manager:
        return list(STATUS_TRANSITIONS.get(order.status, ()))
    return [Order.Status.CANCELLED] if order.user_id == user.pk and order.status == Order.Status.NEW else []
