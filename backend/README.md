# ReBi backend

Node.js 22 · Express 4 · PostgreSQL 16 · чиста архітектура (`domain` → `application` → `infrastructure` / `interfaces`).

## Запуск (Docker)

1. У корені проєкту (поруч із `docker-compose.yml`) створіть `.env` за зразком `.env.example`. Мінімум: `POSTGRES_PASSWORD`, `JWT_SECRET` (`openssl rand -hex 32`). Для локальної розробки без Google додайте `DEV_AUTH=true`.
2. `docker compose up --build`  (схема `backend/init.sql` і тестові дані `backend/seed.sql` застосуються на порожньому томі; щоб перестворити БД: `docker compose down -v`).
3. Перевірка: `curl localhost:5001/api/health`, `curl localhost:5001/api/catalog`.

## Тести

```bash
cd backend && npm install
npm test                                   # юніт-тести, БД не потрібна
TEST_DATABASE_URL=postgres://rebi_user:ПАРОЛЬ@localhost:5432/rebi_db npm run test:integration
```
Інтеграційний тест проганяє повний сценарій (вхід, транспорт, модерація, каталог, бронювання, продовження, відгуки, застава, чорний список, IoT) на справжній БД зі схемою `init.sql`. Він створює власні дані з унікальними email, але не очищає їх.

## Структура

```
src/
  main.js                        composition root (build() і start())
  config.js                      змінні оточення
  domain/                        сутності, помилки, ціноутворення, правила
  application/use-cases/         бізнес-сценарії
  infrastructure/                Postgres-репозиторії, JWT, Google, пошта, файли
  interfaces/http/               маршрути, контролери, валідація (zod), middleware
tests/unit, tests/integration
```

## Що свідомо НЕ реалізовано (потрібні ваші рішення або ключі)

- **Платежі** (LiqPay / WayForPay / Stripe): таблиці `payments`, `deposits`, `payment_events` є, але шлюз не підключено. Застава створюється зі статусом `pending`; кнопки «утримати/повернути» працюють як облік. Підключення: створення платежу, вебхук із перевіркою підпису, перехід застави в `held`.
- **Apple ID**: лише Google. Додається аналогічно `GoogleTokenVerifier` (колонка `apple_sub` у схемі є).
- **CMS для текстів UA/EN** (FAQ, правила, політика): у схемі немає таблиці, потрібна окрема міграція.
- **Пробіг**: у схемі немає колонки; є телеметрія (батарея, координати).
- **Refresh-токени, SMS, верифікація документів водія**: немає. Токен діє 12 год.
- **Файли** лежать на диску (Docker-том `uploads`), для масштабування перенесіть у S3-сумісне сховище (`LocalFileStorage` замінюється одним класом).
- **Ліміти запитів** тримаються в памʼяті одного процесу.

## Для production

`NODE_ENV=production`, `GOOGLE_CLIENT_ID`, `JWT_SECRET` ≥ 32 символів, `CORS_ORIGIN=https://ваш-домен`, прибрати рядок із `seed.sql` у compose, закрити порт 5432, налаштувати `SMTP_URL`, HTTPS на nginx. Бекенд працює за nginx (`trust proxy`), тому nginx має проксувати і `/api/`, і `/uploads/`.
