from .models import Category
from cart.cart import Cart
def navigation(request):
    cart = Cart(request.session)
    return {'nav_categories': Category.objects.all(), 'cart_count': cart.count, 'cart_total': cart.total}
