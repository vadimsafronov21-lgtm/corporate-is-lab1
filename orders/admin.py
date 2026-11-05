from django.contrib import admin, messages
from django.db import OperationalError
from .models import Order, OrderItem
from .services import transition_order, cancel_order

class ItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    can_delete = False
    readonly_fields = ('product', 'variant', 'name', 'price', 'quantity')
    def has_add_permission(self, request, obj=None):
        return False

@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'name', 'status', 'total', 'created_at')
    list_filter = ('status', 'created_at')
    search_fields = ('=id', 'user__username', 'name', 'phone')
    inlines = [ItemInline]
    actions = ['confirm', 'ship', 'complete', 'cancel_selected']
    readonly_fields = tuple(field.name for field in Order._meta.fields)
    def has_add_permission(self, request):
        return False
    def has_delete_permission(self, request, obj=None):
        return False
    def _transition(self, request, queryset, target):
        for order in queryset:
            try:
                transition_order(order, target, request.user)
            except ValueError as error:
                self.message_user(request, f'Заказ №{order.pk}: {error}', messages.ERROR)
            else:
                self.message_user(request, f'Заказ №{order.pk}: статус обновлён.')
    @admin.action(description='Подтвердить новые заказы', permissions=['change'])
    def confirm(self, request, queryset):
        self._transition(request, queryset, Order.Status.CONFIRMED)
    @admin.action(description='Отправить подтверждённые заказы', permissions=['change'])
    def ship(self, request, queryset):
        self._transition(request, queryset, Order.Status.SHIPPED)
    @admin.action(description='Завершить отправленные заказы', permissions=['change'])
    def complete(self, request, queryset):
        self._transition(request, queryset, Order.Status.DONE)
    @admin.action(description='Отменить заказы и вернуть остатки', permissions=['change'])
    def cancel_selected(self, request, queryset):
        for order in queryset:
            try:
                cancel_order(order, request.user, manager=True)
            except (ValueError, OperationalError) as error:
                self.message_user(request, f'Заказ №{order.pk}: {error}', messages.ERROR)
            else:
                self.message_user(request, f'Заказ №{order.pk} отменён.')
