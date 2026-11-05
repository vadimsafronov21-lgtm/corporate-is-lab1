from decimal import Decimal
from catalog.models import ProductVariant

class Cart:
    KEY = 'cart'
    def __init__(self, session):
        self.session = session
        raw = session.get(self.KEY, {})
        self.data = dict(raw) if isinstance(raw, dict) else {}
    def save(self):
        self.session[self.KEY] = self.data
        self.session.modified = True
    def add(self, item, quantity=1):
        if not item.product.is_active or item.stock <= 0:
            raise ValueError('Товар отсутствует в наличии.')
        key = str(item.pk)
        current = int(self.data.get(key, 0))
        desired = current + quantity
        if quantity < 1 or desired > item.stock:
            raise ValueError('Запрошенное количество превышает остаток.')
        self.data[key] = desired
        self.save()
    def set_quantity(self, item, quantity):
        if quantity < 1 or quantity > item.stock or not item.product.is_active:
            raise ValueError('Допустимое количество: от 1 до доступного остатка.')
        self.data[str(item.pk)] = quantity
        self.save()
    def remove(self, item_id):
        self.data.pop(str(item_id), None)
        self.save()
    def clear(self):
        self.data = {}
        self.save()
        self.session.pop('promo_code', None)
    @property
    def rows(self):
        ids = [int(key) for key in self.data if str(key).isdigit() and len(str(key)) < 16]
        objects = ProductVariant.objects.filter(pk__in=ids).select_related('product', 'product__category')
        result = []
        for item in objects:
            try:
                quantity = int(self.data[str(item.pk)])
            except (ValueError, TypeError):
                continue
            if quantity > 0:
                result.append({'item': item, 'product': item.product, 'quantity': quantity, 'unit_price': item.product.price, 'line_total': item.product.price * quantity, 'stock': item.stock})
        return result
    @property
    def count(self):
        return sum(row['quantity'] for row in self.rows)
    @property
    def total(self):
        return sum((row['line_total'] for row in self.rows), Decimal('0.00'))
