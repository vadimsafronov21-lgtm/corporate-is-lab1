from datetime import timedelta
from decimal import Decimal
from io import BytesIO
from pathlib import Path
from PIL import Image, ImageDraw
from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group, Permission
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand
from django.utils import timezone
from catalog.models import Category, Brand, Product 


CATEGORIES = [('computers', 'Компьютеры'), ('audio', 'Аудио'), ('accessories', 'Аксессуары'), ('monitors', 'Мониторы')]
NAMES = ['Ноутбук Study Pro', 'Наушники Wave', 'Клавиатура Type Air', 'Монитор Clear 27', 'Ноутбук Work Light', 'Колонка Sound Box', 'Мышь Point', 'Монитор Vision 24', 'Мини-ПК Desk', 'Гарнитура Voice', 'USB-хаб Connect', 'Монитор Ultra 32', 'Ноутбук Campus', 'Наушники Studio', 'Веб-камера Meet', 'Монитор Art 27', 'Компьютер Home', 'Колонка Mini', 'Коврик Desk Pad', 'Монитор Game 24', 'Ноутбук Travel', 'Микрофон Podcast', 'Подставка Stand', 'Монитор Office 22']
class Command(BaseCommand):
    help = 'Создать каталог и демонстрационных пользователей без дублей'
    def handle(self, *args, **options):
        group, _ = Group.objects.get_or_create(name='Менеджеры')
        permissions = Permission.objects.filter(content_type__app_label__in=['catalog', 'orders', 'promotions'], codename__in=['view_product', 'change_product', 'view_productvariant', 'change_productvariant', 'add_productvariant', 'view_order', 'change_order', 'view_orderitem', 'view_category', 'view_brand', 'view_promocode', 'change_promocode'])
        group.permissions.set(permissions)
        for login, staff, superuser in [('buyer', False, False), ('manager', True, False), ('admin', True, True)]:
            user, created = get_user_model().objects.get_or_create(username=login, defaults={'is_staff': staff, 'is_superuser': superuser, 'first_name': login, 'email': login+'@example.com', 'phone': '+79991234567'})
            if created:
                user.set_password('StudyPass2026!')
                user.save()
            if login == 'manager':
                user.groups.add(group)
        categories = [Category.objects.get_or_create(slug=slug, defaults={'name': name})[0] for slug, name in CATEGORIES]
        brands = [Brand.objects.get_or_create(name=name)[0] for name in ['TechLine', 'StudyWorks', 'Nova']]
        for i, name in enumerate(NAMES):
            product, created = Product.objects.get_or_create(slug=f'item-{i+1:02}', defaults={'name': name, 'category': categories[i % len(categories)], 'brand': brands[i % len(brands)], 'price': Decimal(1500 + (i % 10) * 3400), 'description': 'Надёжное устройство для работы, учёбы и повседневных задач. Подробные характеристики можно уточнить у менеджера.', 'stock': 0 if i == 7 else 3 + i % 8})
            if created and i % 4 == 0:
                product.old_price = (product.price * Decimal('1.20')).quantize(Decimal('0.01'))
                product.save(update_fields=['old_price'])
            if i % 6 != 5 and not product.image:
                image = Image.new('RGB', (1000, 750), ('#e5eee1', '#e6e8ee', '#ede8df', '#e0eae7')[i % 4])
                d = ImageDraw.Draw(image)
                d.rounded_rectangle((210,160,790,500), radius=20, fill='#243f47')
                d.rectangle((235,187,765,470), fill=['#80a59a','#a2b0c9','#c9b295'][i % 3])
                d.polygon([(170,530),(830,530),(770,580),(230,580)], fill='#526b71')
                d.text((450,325),'TECH', fill='white', stroke_width=1)
                buffer = BytesIO()
                image.save(buffer, format='JPEG', quality=88)
                product.image.save(f'demo-{i+1}.jpg', ContentFile(buffer.getvalue()), save=True)

        self.stdout.write(self.style.SUCCESS(f'Каталог готов: {Product.objects.count()} товаров. buyer / manager / admin, пароль StudyPass2026!'))
