from django.contrib import admin
from .models import PromoCode
@admin.register(PromoCode)
class PromoCodeAdmin(admin.ModelAdmin):
    list_display = ('code', 'kind', 'value', 'used_count', 'usage_limit', 'ends_at', 'is_active')
    list_filter = ('kind', 'is_active')
    search_fields = ('code',)
    readonly_fields = ('used_count',)
