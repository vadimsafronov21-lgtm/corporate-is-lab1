from django.test import TestCase
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group, Permission
from django.urls import reverse
from .models import Ticket

class TicketTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        User = get_user_model()
        cls.employee = User.objects.create_user('alice', password='TestPassword42!')
        cls.other = User.objects.create_user('bob', password='TestPassword42!')
        cls.it = User.objects.create_user('it', password='TestPassword42!')
        group = Group.objects.create(name='ИТ-отдел')
        group.permissions.add(Permission.objects.get(codename='change_ticket'))
        cls.it.groups.add(group)
        cls.ticket = Ticket.objects.create(title='Не работает принтер', author='Алиса', created_by=cls.employee)
        cls.foreign = Ticket.objects.create(title='Чужая заявка', author='Боб', created_by=cls.other)
    def test_empty_posts_show_required_field_errors(self):
        for user, url, field in [
            (self.employee, '/tickets/new/', 'title'),
            (self.employee, reverse('ticket_edit', args=[self.ticket.pk]), 'title'),
            (self.it, reverse('ticket_process', args=[self.ticket.pk]), 'status'),
        ]:
            with self.subTest(url=url):
                self.client.force_login(user)
                response = self.client.post(url, {})
                self.assertEqual(response.status_code, 200)
                self.assertFormError(response.context['form'], field, 'Обязательное поле.')
        self.ticket.refresh_from_db()
        self.assertEqual(self.ticket.status, Ticket.Status.NEW)
        self.assertEqual(self.ticket.title, 'Не работает принтер')

    def test_login_required(self):
        self.assertRedirects(self.client.get('/tickets/'), '/accounts/login/?next=/tickets/')
    def test_employee_sees_only_own(self):
        self.client.force_login(self.employee)
        response = self.client.get('/tickets/')
        self.assertContains(response, self.ticket.title)
        self.assertNotContains(response, self.foreign.title)
    def test_foreign_detail_is_404(self):
        self.client.force_login(self.employee)
        self.assertEqual(self.client.get(reverse('ticket_detail', args=[self.foreign.pk])).status_code, 404)
    def test_create_assigns_author(self):
        self.client.force_login(self.employee)
        response = self.client.post('/tickets/new/', {'title': 'Новая проблема', 'author': 'Алиса', 'priority': 'normal'})
        self.assertEqual(response.status_code, 302)
        self.assertEqual(Ticket.objects.get(title='Новая проблема').created_by, self.employee)
    def test_owner_edits_new(self):
        self.client.force_login(self.employee)
        self.assertEqual(self.client.get(reverse('ticket_edit', args=[self.ticket.pk])).status_code, 200)
    def test_owner_cannot_edit_in_progress(self):
        self.ticket.status = 'in_progress'
        self.ticket.save()
        self.client.force_login(self.employee)
        self.assertEqual(self.client.get(reverse('ticket_edit', args=[self.ticket.pk])).status_code, 403)
    def test_employee_cannot_process(self):
        self.client.force_login(self.employee)
        self.assertEqual(self.client.post(reverse('ticket_process', args=[self.ticket.pk]), {'status': 'done'}).status_code, 403)
    def test_it_sees_all(self):
        self.client.force_login(self.it)
        response = self.client.get('/tickets/')
        self.assertContains(response, self.foreign.title)
    def test_it_processes(self):
        self.client.force_login(self.it)
        response = self.client.post(reverse('ticket_process', args=[self.ticket.pk]), {'status': 'in_progress', 'assignee': self.it.pk})
        self.assertEqual(response.status_code, 302)
        self.ticket.refresh_from_db()
        self.assertEqual(self.ticket.assignee, self.it)
        self.assertEqual(self.ticket.status, 'in_progress')
    def test_search_cyrillic_and_filter(self):
        self.client.force_login(self.it)
        response = self.client.get('/tickets/', {'q': 'ПРИНТЕР', 'status': 'new'})
        self.assertContains(response, self.ticket.title)
        self.assertNotContains(response, self.foreign.title)
    def test_logout_requires_post(self):
        self.client.force_login(self.employee)
        self.assertEqual(self.client.get('/accounts/logout/').status_code, 405)
        self.assertEqual(self.client.post('/accounts/logout/').status_code, 302)
    def test_seed_is_idempotent(self):
        from django.core.management import call_command
        call_command('seed_demo', verbosity=0)
        count = Ticket.objects.count()
        call_command('seed_demo', verbosity=0)
        self.assertEqual(Ticket.objects.count(), count)
