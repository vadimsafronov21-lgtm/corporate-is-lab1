# SPORT SHIFT: платформа Д2-М2

Итоговый проект блока React: покупатель и персонал работают в React, бизнес-правила размеров,
остатков и промокодов проверяются Django API. Исходные учебные проекты сохранены в корне и `labs/`.

## Запуск Windows

Из корня репозитория в первом терминале:

```powershell
cd platform/backend
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py seed_demo
.\.venv\Scripts\python.exe manage.py runserver 8002
```

Во втором терминале из корня:

```powershell
cd platform/frontend
npm ci
npm run dev -- --port 5174
```

Откройте http://localhost:5174/. Вход: `buyer` для покупателя, `manager` для персонала,
`admin` для администратора; учебный пароль `StudyPass2026!`. `seed_demo` создаёт пользователей
при отсутствии и сохраняет изменённые пароли. Используйте вымышленные контакты для демонстрации.

## Запуск Linux и macOS

```bash
cd platform/backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo
python manage.py runserver 8002
```

Во втором терминале: `cd platform/frontend`, `npm ci`, `npm run dev -- --port 5174`.
Сервера останавливаются через Ctrl+C. Базы и изображения создаются локально и не включаются в Git.

## Устройство и проверка

- [Backend: роли, модели, адреса API и тесты](backend/README.md).
- [Frontend: страницы, расширения и проверки](frontend/README.md).
- Переменные окружения показаны в `.env.example` каждого проекта. Способ задания переменных
  описан в соответствующей инструкции; сам по себе файл примера настройки процесса не меняет.
- Vite проксирует `/api/` и `/media/` на Django 8002. Учебный магазин `labs/shop` использует
  другой порт 8001 и отдельную базу; его заказы не смешиваются с заказами SPORT SHIFT.
- Для размеров используются отдельные варианты товара; в заказ отправляется выбранный вариант
  и количество. Клиентские цены не определяют сумму заказа.
- Модуль М2: проверка промокода в корзине, повторная проверка условий при изменении суммы,
  окончательная проверка сервером при оформлении, управление кодами персоналом.

Выбранные расширения итогового проекта: Р6 (ленивая загрузка), Р10 (светлая/тёмная тема),
Р14 (GitHub Actions). Дополнительно выполнено Р7: схема OpenAPI и Swagger UI, проверенные валидатором.
Личная защита, показ устройства и изменение кода по заданию преподавателя выполняются студентом.
