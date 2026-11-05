from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group, Permission
from helpdesk.models import Category, Ticket

class Command(BaseCommand):
    help = 'Создать демонстрационные данные без дублей'
    def handle(self, *args, **options):
        User = get_user_model()
        group, _ = Group.objects.get_or_create(name='ИТ-отдел')
        group.permissions.set(Permission.objects.filter(content_type__app_label='helpdesk', codename__in=['view_ticket', 'change_ticket']))
        users = {}
        for login, first_name, staff, superuser in [('employee', 'Сотрудник', False, False), ('it', 'ИТ-специалист', False, False), ('admin', 'Администратор', True, True)]:
            user, created = User.objects.get_or_create(username=login, defaults={'first_name': first_name, 'is_staff': staff, 'is_superuser': superuser})
            if created:
                user.set_password('StudyPass2026!')
                user.save()
            users[login] = user
        users['it'].groups.add(group)
        categories = [Category.objects.get_or_create(name=n)[0] for n in ['Оборудование', 'Сеть и интернет', 'Программное обеспечение']]
        for i, title in enumerate(['Не печатает принтер в кабинете 305', 'Не работает интернет в аудитории', 'Установить редактор кода', 'Не включается проектор']):
            Ticket.objects.get_or_create(title=title, created_by=users['employee'], defaults={'author': 'Кафедра ИС', 'description': 'Просьба проверить и помочь с решением проблемы.', 'category': categories[i % 3], 'status': ['new', 'in_progress', 'done', 'new'][i], 'assignee': users['it'] if i in [1, 2] else None})
        self.stdout.write(self.style.SUCCESS('Данные готовы. employee / it / admin, пароль StudyPass2026!'))
