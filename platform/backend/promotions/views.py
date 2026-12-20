from django.contrib import messages
from django.shortcuts import redirect
from django.views.decorators.http import require_POST
from cart.cart import Cart
from .services import preview_discount
@require_POST
def apply(request):
    code = request.POST.get('code', '').strip().upper()
    if not code:
        request.session.pop('promo_code', None)
        messages.success(request, 'Промокод убран.')
    else:
        _, error = preview_discount(code, Cart(request.session).total)
        if error:
            messages.error(request, error)
        else:
            request.session['promo_code'] = code
            messages.success(request, 'Промокод применён. Окончательная проверка — при оформлении.')
    return redirect('cart:detail')
