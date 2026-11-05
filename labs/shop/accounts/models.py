from django.contrib.auth.models import AbstractUser
from django.db import models
class User(AbstractUser):
    phone = models.CharField('Телефон', max_length=30, blank=True)
    class Meta:
        verbose_name = 'пользователь'
        verbose_name_plural = 'пользователи'
