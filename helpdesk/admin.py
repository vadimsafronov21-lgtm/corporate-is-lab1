from django.contrib import admin
from .models import Category, Ticket
admin.site.register(Category)
@admin.register(Ticket)
class TicketAdmin(admin.ModelAdmin):
    list_display = ('title', 'author', 'status', 'priority', 'assignee', 'created_at')
    list_filter = ('status', 'priority', 'category')
    search_fields = ('title', 'author', 'description')
    readonly_fields = ('created_at', 'updated_at')
