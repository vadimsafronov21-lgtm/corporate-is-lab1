from django import forms
from django.contrib.auth import get_user_model
from django.db.models import Q
from .models import Ticket

class TicketForm(forms.ModelForm):
    class Meta:
        model = Ticket
        fields = ('title', 'author', 'description', 'category', 'priority')
    def clean_title(self):
        title = self.cleaned_data['title'].strip()
        if len(title) < 5:
            raise forms.ValidationError('Тема должна содержать не меньше 5 символов.')
        return title

class ProcessForm(forms.ModelForm):
    class Meta:
        model = Ticket
        fields = ('status', 'assignee')
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields['assignee'].queryset = get_user_model().objects.filter(Q(groups__name='ИТ-отдел') | Q(is_superuser=True)).distinct()
