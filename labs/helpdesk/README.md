# Учёт заявок ИТ-отдела

Учёт заявок ИТ-отдела. Выполнены обязательные части лабораторных 0 и 0.1.

## Запуск с нуля

Требуются Python 3.12+ и Git. Docker и PostgreSQL не нужны. Откройте терминал в папке проекта после клонирования репозитория.

Windows PowerShell:

```powershell
py -3 -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
.\venv\Scripts\python.exe manage.py migrate
.\venv\Scripts\python.exe manage.py seed_demo
.\venv\Scripts\python.exe manage.py runserver 8000
```

Если команды `py` нет, используйте установленный `python`. В этой локальной копии уже подготовлено окружение. Скрипт `setup.ps1` также умеет найти Python, поставляемый с приложением Codex, если системного Python нет:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\setup.ps1
```

Параметр `-ExecutionPolicy Bypass` действует только для этого процесса, системная политика не меняется. Скрипт создаёт окружение, устанавливает пакеты, применяет миграции, заполняет данные и запускает проверки. Папка `_wheels` в полном комплекте позволяет установить пакеты без сети на Windows x64 с Python 3.12. После клонирования с GitHub пакеты загружаются из PyPI.

Linux и macOS:

```bash
python3 -m venv venv
source venv/bin/activate
python -m pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo
python manage.py runserver 8000
```

Откройте http://127.0.0.1:8000/. Админка: http://127.0.0.1:8000/admin/.
Для последующих запусков на Windows достаточно `start.cmd`. Остановка сервера — Ctrl+C.

## Демонстрационные пользователи

`employee` — сотрудник, `it` — ИТ-специалист, `admin` — администратор.
Пароль всех демонстрационных пользователей: `StudyPass2026!`. Это опубликованные учебные учётные записи только для локальной демонстрации. `seed_demo` создаёт их только при отсутствии и не сбрасывает изменённые пароли. 

## Проверки

```powershell
.\venv\Scripts\python.exe manage.py check
.\venv\Scripts\python.exe manage.py makemigrations --check --dry-run
.\venv\Scripts\python.exe manage.py test
```

Запускайте команды из папки с `manage.py`. Ожидается 13 проходящих тестов. Проверки покрывают права, валидацию, основные действия и негативные сценарии. Тесты используют отдельную временную базу.

## Хранение данных

Код хранится в Git, база — в `db.sqlite3`, загруженные изображения — в `media/`. Окружение `venv/`, база и `media/` исключены из Git. Демонстрационные данные создаются командой `seed_demo`; повторный запуск не добавляет дубли. Оригинальные иллюстрации создаются локально с Pillow и не требуют внешних сайтов. 

Для демонстрации используются `DEBUG=True`, локальный секрет и адрес 127.0.0.1. Перед размещением в интернете нужны отдельные настройки безопасности, секреты и сервер WSGI/ASGI. `runserver` предназначен для локальной разработки.

## Сценарии и файлы

Сотрудник входит, создаёт заявку, видит только свои записи и изменяет только новую заявку. ИТ-специалист видит общую очередь, ищет заявки, назначает исполнителя и меняет статус. Администратор ведёт категории и пользователей.

`helpdesk/models.py` — модели Category и Ticket, `forms.py` — формы, `views.py` — права и обработчики, `urls.py` — маршруты, `tests.py` — 13 тестов. Все страницы наследуют `templates/helpdesk/base.html`. Выход выполняется POST-запросом с CSRF-токеном.

Маршруты: `/hello/`, `/tickets/`, `/tickets/new/`, `/tickets/<id>/`, `/tickets/<id>/edit/`, `/tickets/<id>/process/`.

Поиск использует Python casefold для корректной кириллицы на SQLite. Это простое решение для небольшого прототипа; каталог магазина использует нормализованное поле в базе.

Для задания из лабораторной 0 создайте запись через консоль:

```powershell
.\venv\Scripts\python.exe manage.py shell
```

```python
from helpdesk.models import Ticket
Ticket.objects.create(title="Не печатает принтер в 305", author="Кафедра ИС")
```

Запись без created_by видна ИТ-отделу; чтобы сотрудник видел её, назначьте created_by в админке или в консоли.
