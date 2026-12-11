import re
from django import forms
class CheckoutForm(forms.Form):
    name = forms.CharField(label='Получатель', max_length=150)
    phone = forms.CharField(label='Телефон', max_length=30)
    email = forms.EmailField(label='Почта')
    address = forms.CharField(label='Адрес доставки', max_length=300)
    comment = forms.CharField(label='Комментарий', required=False, widget=forms.Textarea)
    def clean_phone(self):
        value = self.cleaned_data['phone']
        digits = re.sub(r'\D', '', value)
        if not 10 <= len(digits) <= 15:
            raise forms.ValidationError('Укажите телефон: от 10 до 15 цифр.')
        return value
