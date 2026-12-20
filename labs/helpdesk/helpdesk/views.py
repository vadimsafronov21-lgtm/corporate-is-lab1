from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.core.exceptions import PermissionDenied
from django.db.models import Q
from django.http import HttpResponse
from django.shortcuts import get_object_or_404, redirect, render
from .forms import ProcessForm, TicketForm
from .models import Ticket

def hello(request):
    return HttpResponse('Привет! Это учёт заявок ИТ-отдела.')

def is_it(user):
    return user.is_superuser or user.groups.filter(name='ИТ-отдел').exists()

def visible_tickets(user):
    qs = Ticket.objects.select_related('category', 'created_by', 'assignee')
    return qs if is_it(user) else qs.filter(created_by=user)

@login_required
def ticket_list(request):
    tickets = visible_tickets(request.user)
    query = request.GET.get('q', '').strip()
    status = request.GET.get('status', '')
    if query:
        # Python casefold keeps Cyrillic search correct on stock SQLite.
        ids = [t.pk for t in tickets if query.casefold() in (t.title + ' ' + t.description + ' ' + t.author).casefold()]
        tickets = tickets.filter(pk__in=ids)
    if status in Ticket.Status.values:
        tickets = tickets.filter(status=status)
    return render(request, 'helpdesk/ticket_list.html', {'tickets': tickets, 'statuses': Ticket.Status.choices, 'q': query, 'status': status})

@login_required
def ticket_detail(request, pk):
    ticket = get_object_or_404(visible_tickets(request.user), pk=pk)
    return render(request, 'helpdesk/ticket_detail.html', {'ticket': ticket, 'can_edit': ticket.can_edit(request.user), 'is_it': is_it(request.user)})

@login_required
def ticket_create(request):
    form = TicketForm(request.POST if request.method == 'POST' else None)
    if request.method == 'POST' and form.is_valid():
        ticket = form.save(commit=False)
        ticket.created_by = request.user
        ticket.save()
        messages.success(request, 'Заявка создана.')
        return redirect('ticket_detail', pk=ticket.pk)
    return render(request, 'helpdesk/form.html', {'form': form, 'title': 'Новая заявка'})

@login_required
def ticket_edit(request, pk):
    ticket = get_object_or_404(visible_tickets(request.user), pk=pk)
    if not ticket.can_edit(request.user):
        raise PermissionDenied
    form = TicketForm(request.POST if request.method == 'POST' else None, instance=ticket)
    if request.method == 'POST' and form.is_valid():
        form.save()
        messages.success(request, 'Заявка сохранена.')
        return redirect('ticket_detail', pk=ticket.pk)
    return render(request, 'helpdesk/form.html', {'form': form, 'title': 'Редактирование заявки'})

@login_required
def ticket_process(request, pk):
    if not is_it(request.user) or not request.user.has_perm('helpdesk.change_ticket'):
        raise PermissionDenied
    ticket = get_object_or_404(Ticket, pk=pk)
    form = ProcessForm(request.POST if request.method == 'POST' else None, instance=ticket)
    if request.method == 'POST' and form.is_valid():
        form.save()
        messages.success(request, 'Статус и исполнитель обновлены.')
        return redirect('ticket_detail', pk=ticket.pk)
    return render(request, 'helpdesk/form.html', {'form': form, 'title': 'Обработка заявки'})
