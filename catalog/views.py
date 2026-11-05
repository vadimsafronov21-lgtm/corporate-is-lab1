from django.core.paginator import Paginator
from django.db.models import Q
from django.shortcuts import get_object_or_404, render
from .forms import CatalogFilterForm
from .models import Category, Product

def product_list(request, category_slug=None):
    products = Product.objects.filter(is_active=True).select_related('category', 'brand').prefetch_related('variants')
    form = CatalogFilterForm(request.GET)
    category = None
    if category_slug:
        category = get_object_or_404(Category, slug=category_slug)
        products = products.filter(category=category)
    if form.is_valid():
        data = form.cleaned_data
        if data['q']:
            products = products.filter(search_text__contains=data['q'].casefold())
        if data['category']:
            products = products.filter(category=data['category'])
        if data['brand']:
            products = products.filter(brand=data['brand'])
        if data['size']:
            products = products.filter(variants__size=data['size'], variants__stock__gt=0).distinct()
        if data['in_stock']:
            products = products.filter(variants__stock__gt=0).distinct()
        products = products.order_by(data['sort'] or '-created_at', 'pk')
    page = Paginator(products, 8).get_page(request.GET.get('page'))
    params = request.GET.copy()
    params.pop('page', None)
    return render(request, 'catalog/list.html', {'page_obj': page, 'form': form, 'category': category, 'query_string': params.urlencode()})

def product_detail(request, slug):
    product = get_object_or_404(Product.objects.select_related('category', 'brand').prefetch_related('variants'), slug=slug, is_active=True)
    return render(request, 'catalog/detail.html', {'product': product})
