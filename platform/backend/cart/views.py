from django.contrib import messages
from django.shortcuts import get_object_or_404, redirect, render
from django.views.decorators.http import require_POST
from catalog.models import ProductVariant
from .cart import Cart
from .forms import QuantityForm

def detail(request):
    cart = Cart(request.session)
    from promotions.services import preview_discount
    code = request.session.get('promo_code', '')
    discount, promo_error = preview_discount(code, cart.total)
    return render(request, 'cart/detail.html', {'cart': cart, 'code': code, 'discount': discount, 'promo_error': promo_error, 'payable': cart.total - discount})

@require_POST
def add(request, pk):
    item = get_object_or_404(ProductVariant, pk=pk, product__is_active=True)
    form = QuantityForm(request.POST)
    if form.is_valid():
        try:
            Cart(request.session).add(item, form.cleaned_data['quantity'])
            messages.success(request, 'Товар добавлен в корзину.')
        except ValueError as error:
            messages.error(request, str(error))
    else:
        messages.error(request, 'Введите целое положительное количество.')
    return redirect('cart:detail')

@require_POST
def update(request, pk):
    item = get_object_or_404(ProductVariant, pk=pk)
    form = QuantityForm(request.POST)
    if form.is_valid():
        try:
            Cart(request.session).set_quantity(item, form.cleaned_data['quantity'])
        except ValueError as error:
            messages.error(request, str(error))
    else:
        messages.error(request, 'Введите целое положительное количество.')
    return redirect('cart:detail')

@require_POST
def remove(request, pk):
    Cart(request.session).remove(pk)
    return redirect('cart:detail')

@require_POST
def clear(request):
    Cart(request.session).clear()
    return redirect('cart:detail')
