from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from .views import CategoryList, OrderViewSet, ProductViewSet, ProfileView, RegisterView

catalog_router = DefaultRouter()
catalog_router.register('products', ProductViewSet, basename='api-product')
order_router = DefaultRouter()
order_router.register('orders', OrderViewSet, basename='api-order')

urlpatterns = [
    path('catalog/categories/', CategoryList.as_view()),
    path('catalog/', include(catalog_router.urls)),
    path('auth/register/', RegisterView.as_view()),
    path('auth/token/', TokenObtainPairView.as_view()),
    path('auth/token/refresh/', TokenRefreshView.as_view()),
    path('auth/me/', ProfileView.as_view()),
    path('', include(order_router.urls)),
]
