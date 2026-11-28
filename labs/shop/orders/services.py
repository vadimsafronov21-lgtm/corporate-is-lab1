from decimal import Decimal, ROUND_HALF_UP
from django.db import transaction
from django.db.models import F
from catalog.models import Product
from .models import Order, OrderItem


@transaction.atomic
def place_order(user, cart=None, details=None, code='', *, items=None):
    if not user.is_authenticated:
        raise ValueError('Для оформления войдите в систему.')
    if items is None:
        rows = cart.rows if cart is not None else []
        if not rows or len(rows) != len(cart.data):
            raise ValueError('Корзина пуста или содержит удалённые товары. Проверьте её.')
        items = [{'product_id': row['item'].pk, 'quantity': row['quantity']} for row in rows]
    if not items:
        raise ValueError('Корзина пуста.')
    ids = [row['product_id'] for row in items]
    if len(ids) != len(set(ids)):
        raise ValueError('Один товар не должен повторяться в заказе.')
    normalized_code = code.strip().upper()
    if normalized_code and normalized_code != 'STUDENT10':
        raise ValueError('Промокод не найден.')
    subtotal = Decimal('0.00')
    checked = []
    # Stable lock order prevents opposing carts from locking products in reverse order.
    for row in sorted(items, key=lambda row: row['product_id']):
        try:
            item = Product.objects.select_for_update().select_related('category').get(pk=row['product_id'])
        except Product.DoesNotExist as exc:
            raise ValueError('Товар удалён. Обновите корзину.') from exc
        product = item
        quantity = row['quantity']
        if not product.is_active or type(quantity) is not int or quantity < 1 or quantity > item.stock:
            raise ValueError(f'Недостаточно товара «{product.name}» в наличии.')
        line_total = product.price * quantity
        if subtotal + line_total > Decimal('9999999999.99'):
            raise ValueError('Сумма заказа слишком велика. Уменьшите количество товаров.')
        # Conditional UPDATE prevents overselling even when select_for_update is a no-op in SQLite.
        changed = Product.objects.filter(pk=item.pk, stock__gte=quantity).update(stock=F('stock') - quantity)
        if changed != 1:
            raise ValueError(f'Остаток товара «{product.name}» изменился. Обновите корзину.')
        subtotal += line_total
        checked.append((item, product, quantity))
    discount = (subtotal * Decimal('0.1')).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP) if normalized_code else Decimal('0.00')

    order = Order.objects.create(user=user, subtotal=subtotal, discount=discount, total=subtotal-discount, promo_code=normalized_code, **details)
    for item, product, quantity in checked:
        OrderItem.objects.create(order=order, product=product,  name=product.name, price=product.price, quantity=quantity)
    return order

@transaction.atomic
def cancel_order(order, user, manager=False):
    order = Order.objects.select_for_update().get(pk=order.pk)
    allowed_manager = manager and (user.is_superuser or (user.is_staff and user.groups.filter(name='Менеджеры').exists() and user.has_perm('orders.change_order')))
    if order.user_id != user.pk and not allowed_manager:
        raise ValueError('Нет прав для отмены заказа.')
    allowed = [Order.Status.NEW, Order.Status.CONFIRMED] if allowed_manager else [Order.Status.NEW]
    if order.status not in allowed:
        raise ValueError('Этот заказ уже нельзя отменить.')
    changed = Order.objects.filter(pk=order.pk, status=order.status).update(status=Order.Status.CANCELLED)
    if changed != 1:
        raise ValueError('Статус заказа изменился. Обновите страницу.')
    for line in order.items.all():
        Product.objects.filter(pk=line.product_id).update(stock=F('stock') + line.quantity)
    order.status = Order.Status.CANCELLED
    return order

def transition_order(order, target, user):
    if not (user.is_superuser or (user.is_staff and user.groups.filter(name='Менеджеры').exists() and user.has_perm('orders.change_order'))):
        raise ValueError('Требуются права менеджера.')
    transitions = {Order.Status.NEW: Order.Status.CONFIRMED, Order.Status.CONFIRMED: Order.Status.SHIPPED, Order.Status.SHIPPED: Order.Status.DONE}
    order.refresh_from_db()
    if transitions.get(order.status) != target:
        raise ValueError('Недопустимый переход статуса.')
    if Order.objects.filter(pk=order.pk, status=order.status).update(status=target) != 1:
        raise ValueError('Статус изменился. Обновите страницу.')
