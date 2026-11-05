from django.contrib import admin
from .models import Category, Brand, Product 
admin.site.register(Category)
admin.site.register(Brand)

@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ('name', 'category', 'brand', 'price', 'stock',  'is_active')
    list_editable = ('price', 'stock',  'is_active')
    list_filter = ('category', 'brand', 'is_active')
    search_fields = ('name', 'description')
    prepopulated_fields = {'slug': ('name',)}

