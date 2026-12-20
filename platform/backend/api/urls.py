from django.urls import path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView, SpectacularRedocView
from .views import RegisterView, ProfileView, ProductViewSet, CategoryList, BrandList, OrderViewSet, StaffOrderViewSet, StaffProductViewSet, StaffVariantViewSet, StaffPromoViewSet, PromoCheckView

router = DefaultRouter()
router.register('catalog/products', ProductViewSet, basename='api-product')
router.register('orders', OrderViewSet, basename='api-order')
router.register('staff/products', StaffProductViewSet, basename='staff-product')
router.register('staff/variants', StaffVariantViewSet, basename='staff-variant')
router.register('staff/promos', StaffPromoViewSet, basename='staff-promo')

urlpatterns = [
    path('auth/token/', TokenObtainPairView.as_view(), name='token_obtain_pair'),
    path('auth/token/refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path('auth/register/', RegisterView.as_view()), path('auth/me/', ProfileView.as_view()),
    path('catalog/categories/', CategoryList.as_view()), path('catalog/brands/', BrandList.as_view()),
    path('promo/check/', PromoCheckView.as_view()),
    path('staff/orders/', StaffOrderViewSet.as_view({'get':'list'})),
    path('staff/orders/<int:pk>/', StaffOrderViewSet.as_view({'get':'retrieve'})),
    path('staff/orders/<int:pk>/transition/', StaffOrderViewSet.as_view({'post':'transition'})),
    path('schema/', SpectacularAPIView.as_view(), name='schema'),
    path('docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
    path('redoc/', SpectacularRedocView.as_view(url_name='schema'), name='redoc'),
] + router.urls
