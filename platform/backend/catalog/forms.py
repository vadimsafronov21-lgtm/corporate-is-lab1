from django import forms
from .models import Brand, Category
class CatalogFilterForm(forms.Form):
    q = forms.CharField(label='Поиск', required=False, max_length=200)
    category = forms.ModelChoiceField(label='Категория', queryset=Category.objects.all(), required=False, empty_label='Все категории')
    brand = forms.ModelChoiceField(label='Бренд', queryset=Brand.objects.all(), required=False, empty_label='Все бренды')
    size = forms.CharField(label='Размер', required=False, max_length=20)
    in_stock = forms.BooleanField(label='Только в наличии', required=False)
    sort = forms.ChoiceField(label='Сортировка', required=False, choices=[('', 'Сначала новинки'), ('price', 'Цена: по возрастанию'), ('-price', 'Цена: по убыванию'), ('name', 'По названию')])
