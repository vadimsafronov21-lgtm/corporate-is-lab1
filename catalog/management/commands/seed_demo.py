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
from catalog.models import Category, Brand, Product , ProductVariant
from promotions.models import PromoCode

CATEGORIES = [('running', 'Бег'), ('training', 'Тренировки'), ('outdoor', 'Активный отдых'), ('team', 'Командный спорт')]
NAMES = ['Кроссовки Sprint Flow', 'Футболка Training Core', 'Куртка Trail Wind', 'Шорты Team Motion', 'Кроссовки Pace Pro', 'Легинсы Flex Studio', 'Ветровка Summit Light', 'Майка Court Active', 'Кроссовки Daily Run', 'Худи Warm Balance', 'Брюки Trek Route', 'Форма Match Day', 'Кроссовки Tempo Shift', 'Топ Move Comfort', 'Флиска Ridge Soft', 'Шорты Field Play', 'Кроссовки Aero Road', 'Толстовка Power Set', 'Жилет Peak Layer', 'Футболка Club Line', 'Кроссовки Long Distance', 'Брюки Stretch Gym', 'Куртка Forest Guard', 'Майка Sport Basic']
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
        brands = [Brand.objects.get_or_create(name=name)[0] for name in ['SHIFT', 'PULSE', 'NORTHLINE']]
        for i, name in enumerate(NAMES):
            product, created = Product.objects.get_or_create(slug=f'item-{i+1:02}', defaults={'name': name, 'category': categories[i % len(categories)], 'brand': brands[i % len(brands)], 'price': Decimal(1900 + (i % 9) * 700), 'description': 'Лёгкая и удобная экипировка для активного дня. Продуманный крой и прочные материалы. Выберите размер с доступным остатком.', })
            if created:
                for j, size in enumerate(['40','41','42','43'] if i % 4 == 0 else ['S','M','L','XL']):
                ProductVariant.objects.get_or_create(product=product, size=size, defaults={'sku': f'SPT-{i+1:03}-{size}', 'stock': 0 if i == 7 else 2 + (i+j) % 7})
            if i % 6 != 5 and not product.image:
                image = Image.new('RGB', (1000, 750), ('#e5eee1', '#e6e8ee', '#ede8df', '#e0eae7')[i % 4])
                d = ImageDraw.Draw(image)
                # Original product illustrations made with Pillow; no remote image dependency.
                if i % 4 == 0:
                d.polygon([(210,460),(270,365),(370,390),(450,305),(550,380),(690,420),(760,480),(740,540),(240,540),(200,510)], fill='#264f44')
                d.rounded_rectangle((205,510,755,555), radius=17, fill='#fafbf5')
                for x in [410,450,490]:
                    d.line((x,395,x+65,425), fill='#c9df93', width=12)
            else:
                d.polygon([(360,190),(290,215),(180,360),(270,425),(330,340),(330,570),(670,570),(670,340),(730,425),(820,360),(710,215),(640,190),(580,235),(420,235)], fill=['#365b46','#7986a0','#b58361'][i % 3])
                d.arc((420,155,580,290),0,180,fill='#e8eddc',width=14)
                d.text((455,365),'SHIFT',fill='white',stroke_width=1)
                buffer = BytesIO()
                image.save(buffer, format='JPEG', quality=88)
                product.image.save(f'demo-{i+1}.jpg', ContentFile(buffer.getvalue()), save=True)
        PromoCode.objects.get_or_create(code='STUDENT10', defaults={'kind': 'percent', 'value': 10, 'starts_at': timezone.now()-timedelta(days=1), 'ends_at': timezone.now()+timedelta(days=365), 'usage_limit': 100, 'min_total': 1000})
    PromoCode.objects.get_or_create(code='SAVE500', defaults={'kind': 'fixed', 'value': 500, 'starts_at': timezone.now()-timedelta(days=1), 'ends_at': timezone.now()+timedelta(days=365), 'usage_limit': 100, 'min_total': 3000})
        self.stdout.write(self.style.SUCCESS(f'Каталог готов: {Product.objects.count()} товаров. buyer / manager / admin, пароль StudyPass2026!'))
