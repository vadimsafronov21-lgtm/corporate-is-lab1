"""Russian descriptions and executable request examples for the generated schema.

Serializers remain the source of field types; this hook supplies localized prose
and examples without duplicating request/response field definitions.
"""

DESCRIPTIONS = {
    '/api/auth/me/': 'Профиль текущего пользователя. Роль is_manager рассчитывается сервером; редактируются только личные данные.',
    '/api/auth/register/': 'Регистрация покупателя. Пароль проверяется Django; поля ролей игнорируются.',
    '/api/auth/token/': 'Вход по логину и паролю, получение пары JWT access/refresh.',
    '/api/auth/token/refresh/': 'Обновление access-токена по действующему refresh-токену.',
    '/api/catalog/categories/': 'Открытый список категорий без пагинации.',
    '/api/catalog/brands/': 'Открытый список брендов без пагинации.',
    '/api/catalog/products/': 'Открытый каталог активных товаров. Пагинация по 8, фильтры по категории, бренду и размеру, поиск кириллицы без учёта регистра.',
    '/api/catalog/products/{id}/': 'Активный товар, его размеры и остаток каждого размера. Неактивный товар возвращает 404.',
    '/api/orders/': 'Список собственных заказов либо оформление заказа одной транзакцией. Цены, статус и суммы вычисляет сервер. Ошибка откатывает остатки и использование промокода.',
    '/api/orders/{id}/': 'Подробности собственного заказа со снимками цен. Чужой заказ возвращает 404.',
    '/api/orders/{id}/cancel/': 'Отмена собственного нового заказа. Остатки восстанавливаются ровно один раз; повторная отмена — 400.',
    '/api/promo/check/': 'Открытая проверка промокода по сумме корзины без авторизации и расходования лимита. Возвращает скидку или причину отказа. Оформление повторно считает сумму по данным БД.',
    '/api/staff/orders/': 'Все заказы для менеджера, необязательный фильтр по статусу.',
    '/api/staff/orders/{id}/': 'Подробности заказа любого покупателя для менеджера.',
    '/api/staff/orders/{id}/transition/': 'Переход new → confirmed → shipped → done либо отмена new/confirmed. Остальные переходы возвращают 400.',
    '/api/staff/products/': 'Каталог менеджера, включая скрытые товары. Создание товара поддерживает фотографию multipart/form-data; размеры добавляются отдельно.',
    '/api/staff/products/{id}/': 'Просмотр и изменение товара менеджером, включая загрузку новой фотографии.',
    '/api/staff/variants/': 'Размеры и остатки для менеджера. Создание требует товар, размер и неотрицательный остаток. SKU генерируется при отсутствии.',
    '/api/staff/variants/{id}/': 'Просмотр и редактирование размера. Пара товар–размер и SKU должны быть уникальны.',
    '/api/staff/promos/': 'Промокоды для менеджера: список с числом использований или создание. Процент не выше 100; окончание позже начала.',
    '/api/staff/promos/{id}/': 'Просмотр, редактирование и деактивация промокода. used_count изменяет только сервис оформления.',
    '/api/schema/': 'Схема OpenAPI платформы SPORT SHIFT на русском языке.',
}

EXAMPLES = {
    ('/api/auth/token/', 'post'): {'username':'buyer', 'password':'StudyPass2026!'},
    ('/api/auth/token/refresh/', 'post'): {'refresh':'<refresh JWT из ответа входа>'},
    ('/api/auth/register/', 'post'): {'username':'newbuyer', 'password':'StudyPass2026!','first_name':'Иван','email':'buyer@example.com','phone':'+79991234567'},
    ('/api/auth/me/', 'patch'): {'first_name':'Иван','phone':'+79991234567'},
    ('/api/orders/', 'post'): {'name':'Иван','phone':'+79991234567','email':'buyer@example.com','address':'Новосибирск, ул. Спортивная, 1','comment':'Позвонить заранее','promo_code':'STUDENT10','items':[{'variant_id':1,'quantity':2}]},
    ('/api/staff/orders/{id}/transition/', 'post'): {'status':'confirmed'},
    ('/api/promo/check/', 'post'): {'code':'STUDENT10','subtotal':'3000.00'},
    ('/api/staff/products/', 'post'): {'name':'Футболка Shift','slug':'shift-shirt','description':'Для тренировок','price':'1500.00','category':1,'brand':1,'is_active':True},
    ('/api/staff/products/{id}/', 'patch'): {'price':'1700.00','is_active':True},
    ('/api/staff/variants/', 'post'): {'product':1,'size':'M','stock':10},
    ('/api/staff/variants/{id}/', 'patch'): {'stock':15},
    ('/api/staff/promos/', 'post'): {'code':'SUMMER10','kind':'percent','value':'10.00','starts_at':'2026-01-01T00:00:00Z','ends_at':'2027-01-01T00:00:00Z','usage_limit':100,'min_total':'1000.00','is_active':True},
    ('/api/staff/promos/{id}/', 'patch'): {'is_active':False},
}


def localize_schema(result, generator, request, public):
    for path, operations in result['paths'].items():
        for method, operation in operations.items():
            if method not in ('get', 'post', 'patch', 'put', 'delete'):
                continue
            operation['description'] = DESCRIPTIONS.get(path, 'Документация API платформы SPORT SHIFT.')
            for parameter in operation.get('parameters', []):
                name = parameter['name']
                parameter['description'] = {
                    'id':'Идентификатор объекта.', 'page':'Номер страницы; по 8 объектов.',
                    'search':'Поиск по названию и описанию без учёта регистра, включая кириллицу.',
                    'category':'Идентификатор категории.', 'brand':'Идентификатор бренда.',
                    'size':'Точное значение размера.', 'ordering':'Поле сортировки; минус означает убывание.',
                    'status':'Фильтр по статусу заказа.', 'format':'Формат выдачи схемы.',
                    'lang':'Язык описания схемы.',
                }.get(name, 'Параметр запроса.')
            example = EXAMPLES.get((path, method))
            if example:
                for content in operation.get('requestBody', {}).get('content', {}).values():
                    content['examples'] = {'Запрос': {'summary':'Пример запроса', 'value':example}}
            for code, response in operation.get('responses', {}).items():
                response['description'] = 'Успешный ответ.' if code.startswith('2') else 'Ошибка запроса.'
            error_codes = {'401':'Требуется действующий JWT.'}
            if method in ('post','patch','put'):
                error_codes['400'] = 'Ошибка полей или нарушение бизнес-правила; данные не изменены.'
            if path.startswith('/api/staff/'):
                error_codes['403'] = 'Требуются права менеджера.'
            if '{id}' in path:
                error_codes['404'] = 'Объект не найден или принадлежит другому покупателю.'
            for code, description in error_codes.items():
                operation['responses'].setdefault(code, {'description':description, 'content':{'application/json':{'schema':{'type':'object','properties':{'detail':{'type':'string'}}},'example':{'detail':description}}}})
    return result
