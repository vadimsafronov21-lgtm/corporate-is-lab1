# API contract

Base URL: `http://127.0.0.1:8002/api/`. JSON unless uploading a photo. Send `Authorization: Bearer <access>` for protected endpoints. JWT pair response is `{access, refresh}`; refresh returns a fresh access token. Default API permission is IsAuthenticated; public routes explicitly override it. Errors use DRF field arrays or `{detail: ...}`. Anonymous protected requests return 401; buyer requests to staff endpoints return 403; another buyer's order returns 404.

| Method | Route | Access | Behavior |
|---|---|---|---|
| POST | `/auth/register/` | Public | Create buyer from username, password, first_name, email, phone |
| POST | `/auth/token/` | Public | Obtain JWT pair with username/password |
| POST | `/auth/token/refresh/` | Public | Refresh access with refresh token |
| GET, PATCH | `/auth/me/` | Signed in | Read role/profile; edit first_name,last_name,email,phone |
| GET | `/catalog/products/` | Public | Paginated active catalog |
| GET | `/catalog/products/{id}/` | Public | Product detail and size stock |
| GET | `/catalog/categories/` | Public | Category array |
| GET | `/catalog/brands/` | Public | Brand array |
| GET, POST | `/orders/` | Signed in | Own order array / atomic checkout |
| GET | `/orders/{id}/` | Owner | Own order details |
| POST | `/orders/{id}/cancel/` | Owner | Cancel new order, restore stock |
| POST | `/promo/check/` | Public | Preview discount, no usage consumed |
| GET | `/staff/orders/?status=` | Manager | All orders, optional status filter |
| GET | `/staff/orders/{id}/` | Manager | Any order details |
| POST | `/staff/orders/{id}/transition/` | Manager | Validated status transition |
| GET, POST | `/staff/products/` | Manager | Paginated all products / create |
| GET, PATCH | `/staff/products/{id}/` | Manager | Read/edit fields or multipart image |
| GET, POST | `/staff/variants/` | Manager | Paginated sizes / create variant |
| GET, PATCH | `/staff/variants/{id}/` | Manager | Read/edit size and stock |
| GET, POST | `/staff/promos/` | Manager | Promo array / create |
| GET, PATCH | `/staff/promos/{id}/` | Manager | Read/edit or deactivate |
| GET | `/schema/`, `/docs/`, `/redoc/` | Public | OpenAPI schema and documentation |

Catalog query parameters: `search` (Unicode case-insensitive, name/description), `category` and `brand` (integer IDs), `size` (exact size), `ordering=price|-price|name|-name`, `page`. Page size is 8; response `{count,next,previous,results}`. Category `{id,name,slug}`; brand `{id,name}`. Product `{id,name,slug,description,price,image,category,category_name,brand,brand_name,variants,stock,is_active}`. Variants contain `{id,product,size,sku,stock}`. Prices are decimal strings, image is an absolute URL or null, stock is the sum of all size stocks.

Checkout POST `/orders/`:

```json
{"name":"Иван","phone":"+79991234567","email":"buyer@example.com","address":"Новосибирск, ул. Спортивная, 1","comment":"Позвонить заранее","promo_code":"STUDENT10","items":[{"variant_id":1,"quantity":2}]}
```

Every line must select a unique size variant, quantity must be a positive integer. No product-only checkout. Server re-reads current products, prices, size stock and promo validity within a transaction; prices/totals/status/user supplied by the client are ignored. Unknown or inactive variants, insufficient size stock, expired/exhausted/inapplicable promos and amount overflow return 400 and roll back all writes. Total maximum is 9,999,999,999.99. Promo cancellation does not refund its usage count.

Order response: `{id,user,name,phone,email,address,comment,status,status_display,subtotal,discount,promo_code,total,created_at,items,allowed_transitions}`. Items: `{id,variant_id,product_id,size,name,price,quantity,line_total}`. Snapshot name/price remain stable after catalog edits. The buyer may cancel only `new`. Manager transitions are `new → confirmed → shipped → done`, plus `new/confirmed → cancelled`. Send `{status:"confirmed"}`; invalid transitions return 400. `allowed_transitions` is calculated by the same service rules for the current role.

Public promo preview does not require login and never consumes usage. Checkout and staff promo management remain protected. Promo preview POST body `{code,subtotal}`; success `{code,discount,total,valid:true}`. Failure returns 400 with a reason. Preview does not guarantee checkout availability: checkout recalculates its own subtotal and atomically consumes usage. Promo fields: `code,kind` (`percent` or `fixed`), `value,starts_at,ends_at,usage_limit,min_total,is_active`; `used_count` is read only. Percent cannot exceed 100, amounts cannot be negative, end must follow start, usage limit cannot be below consumed count. Deactivate using PATCH `{is_active:false}`.

Staff catalog create/edit accepts JSON or `multipart/form-data`: `name,slug,description,price,category,brand,is_active,image`. IDs reference category/brand lookups. Slugs must be unique; prices nonnegative. Then POST a variant `{product,size,stock}`; SKU is optional and generated if absent. Product/size pairs and SKUs must be unique; stock cannot be negative. Upload a real image file in the multipart `image` field. Created active products immediately appear publicly, with zero stock until a variant is added.

Registration ignores role fields. Profile includes `{id,username,first_name,last_name,email,phone,is_manager}`; username and role are read only. A manager is a superuser or a staff account with the `Менеджеры` group and `orders.change_order` permission.
