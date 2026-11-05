from decimal import Decimal
from django.db import transaction
from django.db.models import F
from catalog.models import Product
from .models import Order, OrderItem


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
        item = Product.objects.select_for_update().select_related('category').get(pk=row['item'].pk)
        product = item
        quantity = row['quantity']
        if not product.is_active or quantity < 1 or quantity > item.stock:
            raise ValueError(f'Недостаточно товара «{product.name}» в наличии.')
        # Conditional UPDATE prevents overselling even when select_for_update is a no-op in SQLite.
        changed = Product.objects.filter(pk=item.pk, stock__gte=quantity).update(stock=F('stock') - quantity)
        if changed != 1:
            raise ValueError(f'Остаток товара «{product.name}» изменился. Обновите корзину.')
        subtotal += product.price * quantity
        checked.append((item, product, quantity))
    discount = Decimal('0.00')
    normalized_code = ''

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
