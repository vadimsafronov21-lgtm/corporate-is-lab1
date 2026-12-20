from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.db import OperationalError
from django.shortcuts import get_object_or_404, redirect, render
from django.views.decorators.http import require_POST
from cart.cart import Cart
from .forms import CheckoutForm
from .models import Order
from .services import place_order, cancel_order

@login_required
def checkout(request):
    cart = Cart(request.session)
    if not cart.rows:
        messages.error(request, 'Добавьте товары в корзину.')
        return redirect('cart:detail')
    form = CheckoutForm(request.POST if request.method == 'POST' else None, initial={'name': request.user.get_full_name(), 'email': request.user.email, 'phone': request.user.phone})
    if request.method == 'POST' and form.is_valid():
        try:
            order = place_order(request.user, cart, form.cleaned_data, request.session.get('promo_code', ''))
        except ValueError as error:
            form.add_error(None, str(error))
        except OperationalError:
            form.add_error(None, 'Магазин обрабатывает другой заказ. Повторите попытку.')
        else:
            cart.clear()
            messages.success(request, 'Заказ оформлен.')
            return redirect('orders:detail', pk=order.pk)
    return render(request, 'orders/checkout.html', {'form': form, 'cart': cart})

@login_required
def history(request):
    return render(request, 'orders/history.html', {'orders': Order.objects.filter(user=request.user)})

@login_required
def detail(request, pk):
    order = get_object_or_404(Order.objects.prefetch_related('items'), pk=pk, user=request.user)
    return render(request, 'orders/detail.html', {'order': order})

@login_required
@require_POST
def cancel(request, pk):
    order = get_object_or_404(Order, pk=pk, user=request.user)
    try:
        cancel_order(order, request.user)
        messages.success(request, 'Заказ отменён, товары возвращены на склад.')
    except ValueError as error:
        messages.error(request, str(error))
    except OperationalError:
        messages.error(request, 'Не удалось завершить отмену. Повторите попытку.')
    return redirect('orders:detail', pk=pk)
