# ReBi — технічний SEO-аудит

19 грудня 2026 року · `feature/seo-optimization` · база `ac03610`

Гілка створена від локальної main. Робоче дерево було чистим, main відставала від origin/main на один коміт. Зміни локальні. Справжні файли середовища, ключі, робочу БД та розгорнуту версію не змінювали.

## Що показала перевірка

Через HTTP перевірено [головну](https://rebi.onrender.com/), [каталог](https://rebi.onrender.com/catalog), [robots.txt](https://rebi.onrender.com/robots.txt) і [sitemap.xml](https://rebi.onrender.com/sitemap.xml). На момент перевірки карта містила 20 URL, з них 13 оголошень і 3 статті. У вихідному HTML каталогу було 13 посилань на оголошення. Ліміт у 30 виявлено в коді, його дію перевірено локально на більшій вибірці. У головної вже були title, description і canonical. Robots дозволяв завантаження ресурсів і вказував правильну карту.

Vite збирає SPA та JSON вбудованих статей. На Render Express читає шаблон з frontend/dist і підставляє публічний HTML, а React монтує інтерактивну сторінку. Раніше при переходах без перезавантаження залишались попередні метадані. В окремому Docker-стеку nginx роздає SPA, backend обслуговує API. Серверну SEO-відповідь слід перевіряти в режимі Render. Для цього режиму потрібні каталог frontend/src з модулями домену та frontend/dist в одному репозиторії з backend.

## Реалізація

- Express і React використовують спільні правила title, description, canonical, Open Graph, Twitter Cards та JSON-LD. Додано WebSite, Organization, BreadcrumbList, Article і Service. Відсутні вигадані рейтинги, відгуки й адреси. Збережено файл Google verification та підтримку змінної перевірки. Публічні метадані українські, перемикач мови інтерфейсу збережено.
- Каталог використовує звичайні посилання з кроком 9, від найновіших. Перша канонічна сторінка — /catalog, наступні — /catalog?page=2 і далі. Параметри фільтрів, сортування та відстеження прибираються з canonical. Фільтри працюють у React. Збережена кнопка «Показати більше». Каталог без району тепер охоплює весь Львів. Пошук із заданим районом лишився. Номер поза діапазоном повертає HTTP 404.
- Для оголошень сервер читає характеристики, опис, доступні тарифи, назву точки отримання й звичайні фото за порядком обкладинки. Оголошення проходять наявний фільтр публічності. Відсутні оголошення отримують 404 і noindex. Додані навігаційні ланцюжки й перехід до форми через #booking. Правила оформлення оренди не змінені.
- П’ять сторінок послуг мають власні H1, вступ, FAQ, посилання в підвалі, до шести останніх відповідних пропозицій та кнопки бронювання. У разі порожньої вибірки ціни не підставляються. Інтерфейс сторінок доступний українською й англійською.

| Сторінка | Вибір оголошень |
|---|---|
| /orenda-elektrovelosypediv-lviv | Електровелосипеди |
| /orenda-elektromopediv-lviv | Електромопеди |
| /orenda-dlya-kurieriv | Тижневі або місячні тарифи. Доставку потрібно погодити з власником. Окремої програми чи гарантованої знижки не заявлено |
| /dovhostrokova-orenda | Тижневі або місячні тарифи |
| /zdaty-v-orendu | Публічні приклади для власників і перехід до наявної форми /list |

- Динамічна карта містить сторінки каталогу, послуги, публічні оголошення та статті. Для оголошення lastmod — максимум vehicles.updated_at і vehicle_tariffs.updated_at. Окреме редагування фотографій ці дати може не змінити. Для решти URL немає надійного часу модифікації. Приватні й службові маршрути виключено, noindex збережено. Robots відкритий для JS, CSS та фото.
- Додано 10 українських матеріалів про вибір моделі, дальність, тарифи, доставку, тижневу оренду, точки видачі, огляд мопеда, батареї, фото й опис оголошення. Доповнено три наявні статті. Нові матеріали вбудовані у збірку без вигаданих дат публікації. Видимі статті БД з тим самим slug мають пріоритет. Міграції не потрібні.
- Редактор і далі зберігає масив рядків. Кожен блок починається з нового рядка. Підтримано `## Заголовок`, `### Підзаголовок`, `- Пункт`, `[Каталог](/catalog)`, `![Опис](/uploads/photo.webp)`. Для фото використовуйте власні ресурси або дозволене політикою CSP сховище. HTML екранується. Перше фото є прев’ю статті. Для вбудованих матеріалів створено тематичні ілюстрації, загальна резервна картка — /rebi.png 1200×630.
- Відкладене завантаження другорядних фото, пріоритет головного фото, резерв висоти для завантаження карток та ілюстрацій. Окремі JS-модулі для сторінки транспорту, кабінету, входу, створення оголошення, результату бронювання, документів і статей. Vite готує Brotli для JS/CSS від 1 КБ. Express узгоджує формат через Accept-Encoding, зберігаючи звичайні файли. Залежності проєкту не додавалися.

## Перевірки

| Перевірка | Результат |
|---|---|
| Frontend build, ESLint, тести | Успіх, 13 з 13 тестів |
| Backend без TEST_DATABASE_URL | 52 пройшли, 3 пропущено за наявними умовами тестів |
| Backend з окремою тимчасовою PostgreSQL | 54 з 55 пройшли. Один давній збій описано нижче |
| SQL | init.sql, prepare, seed.sql і обидва варіанти publicPages пройшли. Вибрано 8 тестових моделей |
| Тести SEO, Render і Google | Успіх. Новий тест обходить 61 URL карти з 35 моделями, 14 статтями, 9 основними сторінками та 3 додатковими сторінками каталогу. Перевіряє canonical, один H1, унікальні title, JSON-LD, прев’ю, HTML, пагінацію, 404, верифікацію, тестовий 301 та Brotli |
| Chrome 375 px | Сім станів від сторінки велосипедів через каталог, сторінку 2, оголошення, блог, статтю до мопедів. По одному H1 і JSON-LD, очікувані title й canonical, ширина документа 375 px |
| Стиснення | 18 файлів після декодування побайтово збігаються з вихідними. Основний JS 345,64 КБ, близько 101 КіБ у Brotli |
| Docker та Git | docker compose config --quiet і git diff --check успішні. Docker daemon недоступний для запуску контейнерів |

### Lighthouse Mobile

Локальна production-збірка Express, сторінка /orenda-elektrovelosypediv-lviv, тестове джерело з 35 моделями без реальних фотографій. По одному запуску на етап. Результати не описують холодний старт Render, затримки Supabase чи реальних відвідувачів.

| Етап | Performance | SEO | Accessibility | FCP | LCP | CLS | TBT |
|---|---:|---:|---:|---:|---:|---:|---:|
| Перша версія сторінки | 76 | 100 | 94 | 0,9 с | 4,0 с | 0,226 | 0 мс |
| Після резервування місця та поділу JS | 89 | 100 | 94 | 0,9 с | 3,8 с | 0 | 0 мс |
| З Brotli | 97 | 100 | 94 | 0,8 с | 2,6 с | 0 | 0 мс |

## Обмеження й подальша перевірка

- backend/tests/integration/flow.test.js викликає POST /api/auth/dev-login. Маршрут відсутній, повертається 404 замість 200. Збій відтворений також на чистій копії ac03610. Для актуалізації сценарію потрібна окрема адаптація тесту до чинного API. Тест не приховували і не вмикали додатковий спосіб входу.
- Каталог і категорії поки читають усю публічну вибірку перед розбиттям. Зі зростанням каталогу варто виміряти SQL та обсяг API. Відфільтровані результати формуються в браузері, сервер показує базову канонічну сторінку.
- Перевірено наявні автоматизовані тести Google. Не виконувались реальний вхід Google, перевірка індексації в Search Console, запуск Docker-контейнерів і вимірювання оновленого сайту на Render. Після публікації варто повторити Lighthouse для сторінок із реальними фото й перевірити sitemap у Search Console. Push, merge та deploy не виконувалися.

## Render

| Змінна | Що встановити |
|---|---|
| SITE_URL | https://rebi.onrender.com або повний майбутній HTTPS origin без шляху. За відсутності використовується поточний домен |
| GOOGLE_SITE_VERIFICATION | Зберегти наявне значення, якщо використовується meta-перевірка |
| REDIRECT_FROM_HOST | Залишити порожньою. Лише після налаштування нового домену, TLS та дозволених origin Google можна вказати rebi.onrender.com без схеми для 301 публічних GET зі збереженням шляху й запиту |

Поточний режим RENDER=true залишити. Не додавати секрети у Vite. Під час зміни домену перевірити також CORS_ORIGIN, якщо він заданий.

## Локальна перевірка

Запускати з кореня репозиторію. За відсутності залежностей виконайте `npm --prefix frontend ci` і `npm --prefix backend ci`.

```sh
npm --prefix frontend run build
npm --prefix frontend run lint
npm --prefix frontend test
npm --prefix backend test
node --test backend/tests/integration/render.test.js backend/tests/integration/seo.test.js
docker compose config --quiet
```

Для ручної перевірки використовуйте окрему локальну PostgreSQL зі схемою backend/init.sql і, за потреби, backend/seed.sql. За налаштованого локального Compose їх завантажує `docker compose up -d postgres` на новому томі. Задайте TEST_DATABASE_URL у поточному терміналі лише для тестової бази. Backend при старті виконує підготовку схеми й фонові завдання.

```sh
RENDER=true NODE_ENV=development PORT=5001 SITE_URL=http://127.0.0.1:5001 \
  REBI_DB_MODE=local DATABASE_URL="${TEST_DATABASE_URL:?Set local test database URL}" \
  JWT_SECRET="$(openssl rand -hex 32)" node backend/index.js
```

В іншому терміналі перевірте джерело HTML, XML і статуси.

```sh
base=http://127.0.0.1:5001
curl -fsS "$base/robots.txt"
curl -fsS "$base/sitemap.xml"
curl -fsS "$base/orenda-elektrovelosypediv-lviv"
curl -fsS "$base/blog/tarify-orendy"
curl -I "$base/account"
curl -I "$base/catalog/999999999"
```

За наявності щонайменше 10 оголошень перейдіть на /catalog?page=2. Відкрийте картку з цієї сторінки й перевірте canonical без параметрів. Порівняйте вихідний HTML з вкладкою Elements після переходів без оновлення. Для мобільного аудиту в Chrome виберіть Lighthouse → Mobile. Звичайний Vite dev server не генерує серверний HTML Express.

## Усі змінені й створені файли

### Змінені (17)

- `backend/src/infrastructure/repositories/PgCatalogRepository.js`
- `backend/src/interfaces/http/publicPages.js`
- `frontend/src/App.jsx`
- `frontend/src/domain/entities/defaultPosts.js`
- `frontend/src/infrastructure/repositories/blogRepository.js`
- `frontend/src/presentation/components/Footer.jsx`
- `frontend/src/presentation/components/PopularModels.jsx`
- `frontend/src/presentation/components/VehicleArt.jsx`
- `frontend/src/presentation/components/account/Articles.jsx`
- `frontend/src/presentation/components/catalog/CatalogCard.jsx`
- `frontend/src/presentation/components/vehicle/Gallery.jsx`
- `frontend/src/presentation/pages/BlogPage.jsx`
- `frontend/src/presentation/pages/BlogPostPage.jsx`
- `frontend/src/presentation/pages/CatalogPage.jsx`
- `frontend/src/presentation/pages/ContentPages.css`
- `frontend/src/presentation/pages/VehiclePage.jsx`
- `frontend/vite.config.js`

### Створені (16)

- `.env.example`
- `SEO_REPORT.md`
- `backend/tests/integration/seo.test.js`
- `frontend/public/bike.png`
- `frontend/public/moped.png`
- `frontend/public/owner.png`
- `frontend/public/range.png`
- `frontend/public/rebi.png`
- `frontend/public/route.png`
- `frontend/public/terms.png`
- `frontend/public/work.png`
- `frontend/src/domain/entities/guides.js`
- `frontend/src/domain/seo.js`
- `frontend/src/domain/services.js`
- `frontend/src/presentation/hooks/useSeo.js`
- `frontend/src/presentation/pages/ServicePage.jsx`

