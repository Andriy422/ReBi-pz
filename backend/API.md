# ReBi API

Базовий URL: `/api` (локально `http://localhost:5001/api`). Усі тіла запитів і відповідей: JSON (крім завантаження файлів: `multipart/form-data`).

## Загальні правила

- **Авторизація:** заголовок `Authorization: Bearer <token>`. Токен дає `POST /auth/google`. Діє 12 годин.
- **Дати:** ISO 8601 **з часовим поясом**: `2026-12-20T10:00:00+02:00` або `...Z`.
- **Гроші:** числа в гривнях (`UAH`), до 2 знаків.
- **Помилки:** `{ "error": "Текст українською", "details": [...] }`. Статуси: 400 некоректні дані, 401 немає/недійсний токен, 403 немає прав або акаунт заблоковано, 404, 409 конфлікт (наприклад, період зайнятий), 413 файл завеликий, 429 забагато запитів.
- **Пагінація:** `?page=1&limit=12` → `{ items, total, page, pages }`.
- **Мова:** `?lang=uk|en` у каталозі й картці обирає `title`/`description`.
- **Файли:** `/uploads/<файл>` віддає фото транспорту (nginx має проксувати `/uploads/` на бекенд).

## Вхід через Google (для фронтенду)

1. Підключіть Google Identity Services, отримайте `credential` (це ID-токен).
2. `POST /auth/google` з `{ "idToken": "<credential>" }` → `{ token, user }`.
3. Зберігайте `token`, надсилайте в `Authorization`.

Для розробки без Google: `DEV_AUTH=true` у `.env`, потім
`POST /auth/dev-login { "email": "me@test.com", "role": "tenant|landlord|admin" }` → `{ token, user }`. У production цей ендпоінт недоступний (404).

## Публічні ендпоінти

| Метод і шлях | Опис |
|---|---|
| `GET /health` | Стан сервісу і БД |
| `GET /vehicles` | Вільний транспорт для карти: `[{id,type,batteryLevel,status,lat,lng}]` |
| `GET /models/popular?limit=6` | Популярні моделі: `[{brand,model,type,bookingsCount,imageUrl}]` (псевдонім `/models`) |
| `GET /stations?city=` | Активні станції |
| `GET /accessories` | Аксесуари з цінами |
| `GET /catalog` | Каталог із фільтрами (нижче) |
| `GET /catalog/:id` | Картка: ТТХ, тарифи, фото, станція, рейтинг орендодавця, `busyPeriods` для календаря |
| `POST /quote` | Розрахунок вартості без створення броні |

**Фільтри `/catalog`:** `type=ebike|emoped`, `range=lt40|40-70|70plus`, `minSpeed`, `maxSpeed`, `minPayload`, `batteryType=removable|non_removable`, `luggageRack=true`, `childSeat=true`, `secondBattery=true`, `maxPriceDay`, `maxPriceWeek`, `stationId`, `from`+`to` (лише вільний у цей період), `sort=newest|price_asc|price_desc|range_desc`.

**`POST /quote`** і **`POST /bookings`** приймають:
```json
{
  "vehicleId": 1,
  "rentalType": "hourly | daily | long_term",
  "startAt": "2026-12-20T10:00:00+02:00",
  "endAt": "2026-12-23T10:00:00+02:00",
  "accessories": [{ "accessoryId": 1, "quantity": 1 }],
  "pickupStationId": 1, "returnStationId": 1,
  "acceptsDriverRequirements": true
}
```
(`pickupStationId`, `returnStationId`, `acceptsDriverRequirements` лише для `/bookings`.)
Відповідь `/quote`: `rentalAmount, accessoriesAmount, depositAmount, totalAmount, payNow, days, hours, available, accessories[]`.

Правила вартості: погодинна оренда до 24 год (не дорожче за добу); подобова бере найвигіднішу комбінацію доба/тиждень/місяць; довгострокова від 30 днів; аксесуари `per_day` множаться на кількість діб.

## Профіль

| | |
|---|---|
| `GET /auth/me` | Поточний користувач |
| `PATCH /users/me` | `{fullName, phone (+380...), preferredLang}` |
| `POST /users/me/become-landlord` | Стати орендодавцем (`tenant` → `landlord`) |

## Бронювання (будь-який авторизований, крім admin)

| | |
|---|---|
| `POST /bookings` | Створити (статус `pending`, чекає підтвердження) |
| `GET /bookings/my?status=&page=` | Мої оренди |
| `GET /bookings/:id` | Деталі (учасники та admin). Телефон співрозмовника видно лише для `active`/`completed` |
| `POST /bookings/:id/cancel` `{reason?}` | Скасувати. Орендар: до початку; орендодавець/admin: з причиною |
| `POST /bookings/:id/extend` `{endAt}` | Продовжити активну оренду (перераховує вартість) |
| `POST /bookings/:id/complete` | Завершити оренду (орендар або орендодавець) |
| `POST /bookings/:id/reviews` `{rating 1-5, comment?}` | Відгук після завершення; впливає на рейтинг |

Життєвий цикл: `pending` → (підтвердження) `active` → `completed`; `pending|active` → `cancelled`. Непідтверджена заявка скасовується автоматично після `BOOKING_CONFIRM_TTL_MIN` хвилин (за замовчуванням 120). Таймер залишку для UI: `endAt` мінус поточний час.

## Орендодавець (роль `landlord`)

| | |
|---|---|
| `GET/POST /landlord/vehicles` | Список (із похідним статусом `free/booked/rented/maintenance/retired`, батареєю, позицією) / створення |
| `GET/PUT /landlord/vehicles/:id` | Деталі / редагування |
| `PATCH /landlord/vehicles/:id/status` `{status: free\|maintenance\|retired}` | Статус (не можна за наявності відкритих броней) |
| `PUT /landlord/vehicles/:id/tariffs` | Тарифи й застава |
| `POST /landlord/vehicles/:id/photos` | multipart, поле `photos` (до 10, JPEG/PNG/WebP, ≤5 МБ) |
| `DELETE /landlord/vehicles/:id/photos/:photoId` | Видалити фото |
| `POST /landlord/vehicles/:id/documents` | multipart: `docType=registration\|purchase_receipt\|other`, `file` (PDF/зображення ≤10 МБ) |
| `GET/POST /landlord/stations`, `PUT /landlord/stations/:id` | Свої станції видачі |
| `GET /landlord/bookings` | Заявки на мій транспорт |
| `POST /landlord/bookings/:id/confirm` | Підтвердити заявку |
| `POST /landlord/bookings/:id/deposit/release` | Повернути заставу (після завершення) |
| `POST /landlord/bookings/:id/deposit/capture` `{amount, reason}` | Утримати заставу за пошкодження |
| `GET /landlord/calendar?from=&to=&vehicleId=` | Календар завантаженості |
| `GET /landlord/analytics?from=&to=` | Дохід, кількість оренд, популярні моделі (за замовчуванням 30 днів) |

Створення транспорту:
```json
{
  "type": "ebike", "brand": "Xiaomi", "model": "Mi Explorer", "year": 2023,
  "titleUa": "...", "titleEn": "...", "descriptionUa": "...", "currentStationId": 1,
  "gpsDeviceId": "tracker-001",
  "options": { "rangeKm": 60, "maxSpeedKmh": 25, "maxPayloadKg": 100, "powerWatts": 250,
               "batteryType": "removable", "hasLuggageRack": true },
  "tariffs": { "priceHour": 50, "priceDay": 300, "priceWeek": 1500, "priceMonth": 5000, "depositAmount": 2000 }
}
```
Нове оголошення має `moderationStatus: "pending"` і не видиме в каталозі до схвалення адміном. Зміна марки/моделі/року/ТТХ повертає його на модерацію, зміна тарифів ні. Мінімальний вік водія: велосипед 14, мопед 16; посвідчення потрібне, якщо потужність мотора більша за `LICENSE_POWER_THRESHOLD_W`.

## Адміністратор (роль `admin`)

| | |
|---|---|
| `GET /admin/moderation/queue` | Черга модерації |
| `POST /admin/vehicles/:id/approve` | Схвалити (потрібні фото й хоча б один документ) |
| `POST /admin/vehicles/:id/reject` `{comment}` | Відхилити з коментарем |
| `POST /admin/vehicles/:id/block` `{reason}` / `unblock` | Примусово зняти з публікації / повернути |
| `GET /admin/vehicles/:id/documents`, `GET /admin/documents/:id/file` | Документи транспорту (приватні, лише адмін) |
| `GET /admin/users?search=&role=&blacklisted=` | Користувачі |
| `POST /admin/users/:id/blacklist` `{blocked: true\|false, reason}` | Чорний список (заблокований одразу втрачає доступ) |
| `GET/POST /admin/accessories`, `PUT /admin/accessories/:id` | Довідник аксесуарів і цін |

## IoT / GPS

`POST /iot/telemetry` із заголовком `x-device-key: <IOT_API_KEY>`:
`{ "gpsDeviceId": "tracker-001", "batteryLevelPct": 77, "latitude": 49.84, "longitude": 24.03, "recordedAt": "..." }` → 204.
Оновлює поточний стан і пише історію. Вимкнено, якщо `IOT_API_KEY` порожній.
