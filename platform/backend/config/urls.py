from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from accounts.views import register
from promotions.views import apply
urlpatterns = [
    path('api/', include('api.urls')),
    path('admin/', admin.site.urls), path('accounts/register/', register, name='register'),
    path('accounts/', include('django.contrib.auth.urls')), path('cart/', include('cart.urls')),
    path('orders/', include('orders.urls')), path('promo/apply/', apply, name='promo_apply'),
    path('', include('catalog.urls')),
]
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
