# SPORT SHIFT backend · D2–M2

Django/DRF API for a sportswear shop. Each size is a separate inventory variant. Checkout, cancellation and promo usage share the transactional services inherited from the Django project. This backend is independent of the root project and `labs/` applications.

Run from this directory (PowerShell):

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo
python manage.py runserver 127.0.0.1:8002
```

The repeatable seed creates 24 products with size variants and generated photographs, brands/categories, promos STUDENT10 and SAVE500, and buyer / manager / admin accounts. Password for all demo users: `StudyPass2026!`. These are classroom credentials. The manager has the `Менеджеры` group and order-change permission. `is_staff` alone does not grant API manager access.

Environment variables are listed in [.env.example](.env.example). Set them in the shell before launching Django; the application does not automatically load `.env`. Default CORS origins are localhost and 127.0.0.1 on port 5174. Add a LAN hostname/address to `DJANGO_ALLOWED_HOSTS` and a matching frontend origin to `CORS_ALLOWED_ORIGINS` when testing from another device. For deployment set a random secret and `DJANGO_DEBUG=0`.

API contracts and the full route table: [API.md](API.md). OpenAPI extension R7: [Swagger UI](http://127.0.0.1:8002/api/docs/), [ReDoc](http://127.0.0.1:8002/api/redoc/), [schema](http://127.0.0.1:8002/api/schema/). `openapi.yaml` is generated from serializers and annotated operations, including request/response structures, filters, authentication and multipart photo uploads.

```powershell
python manage.py check
python manage.py makemigrations --check --dry-run
python manage.py test
python manage.py spectacular --file openapi.yaml --validate --fail-on-warn
```

API tests exercise authentication, role escalation attempts, ownership, Unicode search/pagination/filtering, size selection, inventory rollback, server prices/statuses, decimal overflow, promo limits/expiry/minimum/deactivation, cancellation, status transitions and multipart photographs. Existing Django/domain tests are retained.
