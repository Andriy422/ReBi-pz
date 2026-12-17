# ReBi API

Базовий URL: `/api` (локально `http://localhost:5001/api`). Усі тіла запитів і відповідей: JSON (крім завантаження файлів: `multipart/form-data`).

## Загальні правила

- **Авторизація:** cookie сесії або заголовок `Authorization: Bearer <token>`. Токен дає `POST /auth/google`. Діє 12 годин.
- **Дати:** ISO 8601 **з часовим поясом**: `2026-12-20T10:00:00+02:00` або `...Z`.
- **Гроші:** числа в гривнях (`UAH`), до 2 знаків.
- **Помилки:** `{ "error": "Текст українською", "details": [...] }`. Статуси: 400 некоректні дані, 401 немає/недійсний токен, 403 немає прав або акаунт заблоковано, 404, 409 конфлікт (наприклад, період зайнятий), 413 файл завеликий, 429 забагато запитів.
- **Пагінація:** `?page=1&limit=12` → `{ items, total, page, pages }`.
- **Мова:** `?lang=uk|en` у каталозі й картці обирає `title`/`description`.
- У режимі `REBI_DB_MODE=local` фото доступні за `/uploads/<файл>`. У режимі `supabase` API повертає повні публічні URL фотографій із бакета `rebi-photos`. Приватні документи залишаються на диску бекенда.

## Вхід через Google (для фронтенду)

У [Google Cloud](https://console.cloud.google.com/auth/clients) створіть OAuth-клієнт типу Web application. Додайте `http://localhost` для Docker та `http://localhost:5173` для Vite до Authorized JavaScript origins. У кореневому `.env` задайте `GOOGLE_CLIENT_ID` та виконайте `docker compose up -d --build backend frontend`. Client Secret не потрібен.

1. `GET /auth/config` повертає `googleClientId` або `null`, якщо вхід вимкнено.
2. Кнопка Google Identity Services передає `credential` до `POST /auth/google` як JSON `{ "idToken": "<credential>", "session": "cookie" }`. Відповідь містить `{ user }`, JWT зберігається у HttpOnly cookie. У production потрібен HTTPS.
3. `GET /auth/me` повертає профіль, `POST /auth/logout` з JSON `{}` очищає cookie (204). Вихід не відкликає раніше видані JWT.
4. Для окремого API-клієнта без поля `session` відповідь містить `{ token, user }`. Збіг email без збігу Google ID не дає доступу до наявного профілю.


## Публічні ендпоінти

| Метод і шлях | Опис |
|---|---|
| `GET /health` | Стан сервісу і БД |
| `GET /vehicles` | Вільний транспорт для карти: `[{id,type,batteryLevel,status,lat,lng}]` |
| `GET /models/popular?limit=6` | Популярні моделі |
| `GET /stations` | Активні станції |
| `GET /accessories` | Аксесуари з цінами |
| `GET /catalog` | Масив моделей. Фронтенд фільтрує за характеристиками, станцією та періодом оренди. |
| `GET /catalog/:id` | Технічні характеристики, тарифи, фото, станція та зайняті періоди у полі `busy` |
| `POST /quote` | Розрахунок вартості без створення бронювання |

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
Відповідь `/quote`: `rentalAmount, accessoriesAmount, totalAmount, days, hours, available, accessoryItems[]`.

Достатньо будь-якого одного тарифу або їх комбінації. Каталог повертає поля `pricePerHour`, `pricePerDay`, `pricePerWeek`, `pricePerMonth`. Для відсутніх тарифів значення дорівнює `null`.

Правила вартості: погодинна оренда до 24 год (не дорожче за добу); подобова бере найвигіднішу комбінацію доба/тиждень/місяць; довгострокова від 30 днів; аксесуари `per_day` множаться на кількість діб.

## Профіль

| | |
|---|---|
| `GET /auth/me` | Поточний користувач |
| `POST /auth/profile` | `{fullName, phone (+380...), preferredLang, emailNotifications}` |
| `POST /auth/landlord` | Стати орендодавцем (`tenant` → `landlord`) |

## Бронювання (будь-який авторизований, крім admin)

| | |
|---|---|
| `POST /bookings` | Створити (статус `pending`, чекає підтвердження) |
| `GET /bookings?group=open&page=1` | Мої оренди. Значення group — open, history або all. |
| `GET /bookings/:id` | Деталі (учасники та admin). Телефон співрозмовника видно лише для `active`/`completed` |
| `POST /bookings/:id/cancel` `{reason?}` | Скасувати. Орендар: до початку; орендодавець/admin: з причиною |
| `POST /bookings/:id/extend` `{endAt}` | Продовжити активну оренду (перераховує вартість) |
| `POST /bookings/:id/complete` | Підтвердити повернення після видачі (тільки власник) |

| `GET /chats` | Діалоги поточного користувача за бронюваннями, останнє повідомлення і кількість непрочитаних. |
| `GET /chats/unread` | Загальна кількість непрочитаних вхідних повідомлень у полі `count`. |
| `GET /bookings/:id/messages?before=ID` | До 100 повідомлень у хронологічному порядку й ознака `canSend`. Параметр `before` необов’язковий. |
| `POST /bookings/:id/messages` | Лише учасники відкритого бронювання. Текст `body` від 1 до 1500 символів. Повтор із тим самим `clientId` (UUID) повертає попереднє повідомлення. |
| `POST /bookings/:id/messages/read` | Позначає отримані повідомлення з масиву `ids` як прочитані. Доступ мають лише учасники діалогу. |

Власник підтверджує заявку `pending`. Бронювання стає `active`, але до фактичної передачі поле `handedOverAt` порожнє. Скасування можливе лише до видачі. Після повернення власник завершує оренду, статус змінюється на `completed`.

## Орендодавець (роль `landlord`)

| | |
|---|---|
| `GET/POST /landlord/vehicles` | Список (із похідним статусом `free/booked/rented/maintenance`, батареєю, позицією) / створення |
| `GET/POST /landlord/vehicles/:id` | Деталі / редагування |
| `POST /landlord/vehicles/:id/status` `{status: free\|maintenance\|retired}` | Приховування та видалення заборонено за відкритих бронювань (409). Статус retired остаточно прибирає оголошення з каталогу й кабінету власника, зберігаючи історію оренд. Подальше редагування повертає 404. |
| `POST /landlord/vehicles/:id/tariffs` | Тарифи |
| `POST /landlord/vehicles/:id/photos` | multipart, поле `photos` (до 10, JPEG/PNG/WebP, ≤5 МБ) |
| `POST /landlord/vehicles/:id/documents` | multipart: `docType=registration\|purchase_receipt\|other`, `file` (PDF/зображення ≤10 МБ) |
| `GET/POST /landlord/stations`, `POST /landlord/stations/:id` | Свої станції видачі. Для нової точки у Львові достатньо назви та координат. Без адреси API підставить координати. Введена адреса має містити назву вулиці та номер будинку. |
| `GET /landlord/bookings` | Заявки на мій транспорт |
| `POST /landlord/bookings/:id/confirm` | Підтвердити заявку |
| `POST /landlord/bookings/:id/handover` | Власник позначає видачу в межах підтвердженого періоду. Повторна видача до повернення заборонена. |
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
Нове оголошення одразу доступне в каталозі зі статусом `published`. Фото й документи необов’язкові. Мінімальний вік водія: велосипед 14, мопед 16; посвідчення потрібне, якщо потужність мотора більша за `LICENSE_POWER_THRESHOLD_W`.

## Адміністратор (роль `admin`)

| | |
|---|---|
| `GET /admin/queue` | Черга модерації |
| `POST /admin/vehicles/:id/approve` | Схвалити оголошення з черги |
| `POST /admin/vehicles/:id/reject` `{comment}` | Відхилити з коментарем |
| `POST /admin/vehicles/:id/block` `{reason}` / `unblock` | Примусово зняти з публікації / повернути |
| `GET /admin/vehicles/:id/documents`, `GET /admin/documents/:id` | Документи транспорту (приватні, лише адмін) |
| `GET /admin/users?search=&role=&blacklisted=` | Користувачі |
| `POST /admin/users/:id/blacklist` `{blocked: true\|false, reason}` | Чорний список (заблокований одразу втрачає доступ) |

## Сповіщення

Docker Compose спрямовує пошту на локальний Mailpit (http://localhost:8025), якщо SMTP_URL порожній. Зовнішня доставка потребує SMTP_URL та MAIL_FROM у кореневому .env і перезапуску backend. Користувач керує згодою та мовою через POST /auth/profile. Фонове завдання перевіряє активні оренди щохвилини та надсилає нагадування протягом останньої години. Після продовження час перевіряється знову.

## Додаткові маршрути

- GET /favorites та POST /favorites/:id з JSON `{"selected":true}` керують обраним поточного користувача.
- POST /auth/close вимагає email користувача, анонімізує профіль і знімає з прокату його транспорт. Історія і документи зберігаються.
- GET /articles повертає опубліковані статті. GET і POST /admin/articles доступні адміністратору.
- GET /admin/stats, /admin/bookings, /admin/vehicles повертають статистику, бронювання й оголошення.
- GET і POST /admin/stations керують станціями платформи. POST /admin/stations/:id змінює станцію.
- Для multipart потрібен заголовок X-ReBi зі значенням upload. Поле frames=on позначає кадри 360°.


## Фото у Supabase Storage

1. Задайте `SUPABASE_SECRET_KEY` у кореневому `.env` та у змінних середовища бекенда Render. Використовуйте окремий серверний ключ. Не додавайте його у Vite чи Git.
2. На комп’ютері з оригіналами фото виконайте `docker compose run --rm --no-deps --build backend node scripts/migrate-photos.js`. Скрипт створить публічний бакет `rebi-photos` для JPEG, PNG і WebP до 5 МіБ. Якщо бакет уже приватний, скрипт зупиниться.
3. Скрипт звіряє байти кожної завантаженої фотографії, потім змінює її URL у базі. Оригінали у томі Docker зберігаються. Повторний запуск пропускає вже перенесені фото. Для відсутніх файлів повторіть запуск на комп’ютері з оригіналами.
4. Перезапустіть сервіси з новими налаштуваннями. Перевірте картку оголошення після перезавантаження сторінки. Відсутність серверного ключа у режимі Supabase блокує запис нових фотографій.
