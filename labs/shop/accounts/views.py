from django.contrib.auth import login
from django.shortcuts import redirect, render
from .forms import RegisterForm
def register(request):
    form = RegisterForm(request.POST if request.method == 'POST' else None)
    if request.method == 'POST' and form.is_valid():
        user = form.save()
        login(request, user)
        return redirect('catalog:product_list')
    return render(request, 'form.html', {'form': form, 'title': 'Регистрация'})
