from django.contrib import admin
from .models import Category, Brand, Product , ProductVariant
admin.site.register(Category)
admin.site.register(Brand)
class VariantInline(admin.TabularInline):
    model = ProductVariant
    extra = 0
@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ('name', 'category', 'brand', 'price',  'is_active')
    list_editable = ('price',  'is_active')
    list_filter = ('category', 'brand', 'is_active')
    search_fields = ('name', 'description')
    prepopulated_fields = {'slug': ('name',)}
    inlines = [VariantInline]
