// Лише ізольована TEST_DATABASE_URL зі схемою backend/init.sql та prepare().
// З кореня проєкту: node --test backend/tests/integration/flow.test.js
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const path = require('path');
const fs = require('fs');
const { loadConfig } = require('../../src/config');
const { build } = require('../../src/main');

const { once } = require('node:events');
const { GoogleTokenVerifier } = require('../../src/infrastructure/auth/GoogleTokenVerifier');
const { PgBookingRepository } = require('../../src/infrastructure/repositories/PgBookingRepository');
const { PgLandlordRepository } = require('../../src/infrastructure/repositories/PgLandlordRepository');
const { CreateReview, ManageDeposit } = require('../../src/application/use-cases/BookingLifecycle');
const { ReportTelemetry } = require('../../src/application/use-cases/ReportTelemetry');
const { deviceAuth } = require('../../src/interfaces/http/middleware/auth');
const { parse, schemas } = require('../../src/interfaces/http/schemas');

const DB = process.env.TEST_DATABASE_URL;
const skip = DB ? false : 'TEST_DATABASE_URL не задано';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64');
const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(64)]);

test('повний сценарій оренди', { skip }, async (t) => {
  const uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rebi-'));
  const config = loadConfig({
    NODE_ENV: 'test', DATABASE_URL: DB, JWT_SECRET: 'x'.repeat(40), GOOGLE_CLIENT_ID: 'flow-test.apps.googleusercontent.com',
    UPLOAD_DIR: uploadDir, IOT_API_KEY: 'device-secret',
  });
  // Підміняємо лише обмін з Google. Перевірка профілю, користувачі в PostgreSQL,
  // випуск та перевірка сесійних cookie працюють через штатні сервіси.
  const identities = new Map();
  const googleVerifier = new GoogleTokenVerifier({ clientId: config.googleClientId });
  googleVerifier.client.verifyIdToken = async ({ idToken, audience }) => {
    assert.equal(audience, config.googleClientId);
    if (!identities.has(idToken)) throw new Error('Unknown test credential');
    return { getPayload: () => identities.get(idToken) };
  };
  const { app, database, expirePending } = build(config, { googleVerifier });
  const bookingRepository = new PgBookingRepository({ database });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => { server.close(); await database.close(); fs.rmSync(uploadDir, { recursive: true, force: true }); });

  const call = async (method, url, { as, body = {}, form } = {}) => {
    const headers = {};
    if (as) {
      headers.cookie = as.cookie;
      // Окремі клієнти за тестовим проксі. Ліміт запитів застосовується до кожного IP.
      if (as.id) headers['X-Forwarded-For'] = '2001:db8:' + as.id.toString(16) + '::1';
    }
    let payload;
    if (form) {
      headers['X-ReBi'] = 'upload';
      payload = form;
    } else if (method === 'POST') {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    const res = await fetch(base + url, { method, headers, body: payload });
    const text = await res.text();
    let json; try { json = JSON.parse(text); } catch { json = text; }
    return { status: res.status, body: json, cookie: res.headers.get('set-cookie') };
  };
  const expectOk = (r, status = 200) => assert.strictEqual(r.status, status, JSON.stringify(r.body));

  const sfx = Math.random().toString(36).slice(2, 8);
  const login = async (role, name) => {
    const sub = name.toLowerCase().replaceAll(' ', '-') + '-' + sfx;
    const email = sub + '@example.test';
    const idToken = 'google-test-' + sub;
    identities.set(idToken, { sub, email, name, email_verified: true });
    if (role === 'admin') {
      // Привілейована роль існує до входу й не передається клієнтом.
      await database.query("INSERT INTO users (email, full_name, role, google_sub) VALUES ($1,$2,'admin',$3)", [email, name, sub]);
    }
    const r = await call('POST', '/api/auth/google', { body: { idToken, session: 'cookie' } });
    expectOk(r);
    assert.match(r.cookie, /^rebi_session=.+;.*HttpOnly/);
    assert.ok(!('token' in r.body));
    const user = { id: r.body.user.id, cookie: r.cookie.split(';')[0], role };
    if (role === 'landlord') expectOk(await call('POST', '/api/auth/landlord', { as: user }));
    const me = await call('GET', '/api/auth/me', { as: user });
    expectOk(me);
    assert.equal(me.body.email, email);
    assert.equal(me.body.role, role);
    return user;
  };
  const admin = await login('admin', 'Admin');
  const landlord = await login('landlord', 'Landlord Lviv');
  const tenant = await login('tenant', 'Tenant One');
  const tenant2 = await login('tenant', 'Tenant Two');

  await t.test('health, 401/403', async () => {
    expectOk(await call('GET', '/api/health'));
    assert.strictEqual((await call('GET', '/api/auth/me')).status, 401);
    assert.strictEqual((await call('GET', '/api/landlord/vehicles', { as: tenant })).status, 403);
    assert.strictEqual((await call('GET', '/api/admin/users', { as: landlord })).status, 403);
    assert.strictEqual((await call('POST', '/api/auth/google', { body: { idToken: 'fake-token-123' } })).status, 401);
    assert.strictEqual((await call('POST', '/api/auth/dev-login', { body: { role: 'admin' } })).status, 404);
  });

  let stationId, vehicleId;
  await t.test('орендодавець: станція та транспорт', async () => {
    let r = await call('POST', '/api/landlord/stations', { as: landlord, body: { name: 'Центр', address: 'пл. Ринок 1', latitude: 49.8419, longitude: 24.0316 } });
    expectOk(r, 201); stationId = r.body.id;

    // валідація
    r = await call('POST', '/api/landlord/vehicles', { as: landlord, body: { type: 'ebike' } });
    assert.strictEqual(r.status, 400); assert.ok(r.body.error);

    r = await call('POST', '/api/landlord/vehicles', { as: landlord, body: {
      type: 'ebike', brand: 'Xiaomi', model: 'Test-' + sfx, year: 2023, titleUa: 'Тестовий велосипед', titleEn: 'Test bike',
      currentStationId: stationId, minDriverAge: 12,
      options: { rangeKm: 60, maxSpeedKmh: 25, maxPayloadKg: 100, powerWatts: 250, batteryType: 'removable', hasLuggageRack: true },
      tariffs: { priceHour: 50, priceDay: 300, priceWeek: 1500, depositAmount: 2000 },
    } });
    expectOk(r, 201); vehicleId = r.body.id;
    assert.strictEqual(r.body.moderationStatus, 'published');
    assert.strictEqual(r.body.titleEn, 'Test bike');
    expectOk(await call('GET', `/api/catalog/${vehicleId}`));
    assert.strictEqual(r.body.minDriverAge, 14, 'мінімальний вік для велосипеда 14');
    assert.strictEqual(r.body.requiresLicense, false);

    // чужа станція/транспорт недоступні
    r = await call('GET', `/api/landlord/vehicles/${vehicleId}`, { as: await login('landlord', 'Other') });
    assert.strictEqual(r.status, 404);
  });

  await t.test('фото та повторна модерація (перевірка реального типу файлу)', async () => {
    let f = new FormData(); f.append('photos', new Blob([Buffer.from('not an image at all, just text')], { type: 'image/png' }), 'fake.png');
    let r = await call('POST', `/api/landlord/vehicles/${vehicleId}/photos`, { as: landlord, form: f });
    assert.strictEqual(r.status, 400, 'підроблений PNG має відхилятись');

    f = new FormData(); f.append('photos', new Blob([PNG], { type: 'image/png' }), 'a.png');
    r = await call('POST', `/api/landlord/vehicles/${vehicleId}/photos`, { as: landlord, form: f });
    expectOk(r, 201); assert.strictEqual(r.body[0].isCover, true);
    const photo = await fetch(base + r.body[0].url);
    assert.strictEqual(photo.status, 200);

    assert.deepEqual(Buffer.from(await photo.arrayBuffer()), PNG);

    // Нові оголошення опубліковані відразу й не перебувають у черзі на схвалення.
    r = await call('POST', `/api/admin/vehicles/${vehicleId}/approve`, { as: admin });
    assert.strictEqual(r.status, 409);

    // Стара черга містить записи pending. Перевіряємо відхилення через API та повторну подачу.
    await database.query("UPDATE vehicles SET moderation_status='pending' WHERE id=$1", [vehicleId]);
    const rejected = await call('POST', `/api/admin/vehicles/${vehicleId}/reject`, {
      as: admin, body: { comment: 'Додайте чіткіше фото' },
    });
    expectOk(rejected);
    assert.equal(rejected.body.moderationStatus, 'rejected');
    f = new FormData();
    f.append('photos', new Blob([PNG], { type: 'image/png' }), 'updated.png');
    r = await call('POST', `/api/landlord/vehicles/${vehicleId}/photos`, { as: landlord, form: f });
    expectOk(r, 201);
    const resubmitted = await call('GET', `/api/landlord/vehicles/${vehicleId}`, { as: landlord });
    expectOk(resubmitted);
    assert.strictEqual(resubmitted.body.moderationStatus, 'pending');
    assert.strictEqual(resubmitted.body.moderationComment, null);
  });

  await t.test('модерація: до схвалення транспорту в каталозі немає', async () => {
    let r = await call('GET', `/api/catalog/${vehicleId}`);
    assert.strictEqual(r.status, 404);
    r = await call('GET', '/api/admin/queue', { as: admin });
    expectOk(r); assert.ok(r.body.items.some((i) => i.id === vehicleId));

    r = await call('POST', `/api/admin/vehicles/${vehicleId}/reject`, { as: admin, body: { comment: 'Нечітке фото' } });
    expectOk(r);
    r = await call('POST', `/api/admin/vehicles/${vehicleId}/approve`, { as: admin });
    expectOk(r);

    const vehicle = await call('GET', `/api/landlord/vehicles/${vehicleId}`, { as: landlord });
    expectOk(vehicle);
    assert.equal('documents' in vehicle.body, false);
    assert.strictEqual(vehicle.body.moderationStatus, 'approved');
    assert.equal(vehicle.body.photos.length, 2);
  });

  await t.test('завантаження й читання документів вимкнено', async () => {
    const form = new FormData();
    form.append('file', new Blob([PDF], { type: 'application/pdf' }), 'check.pdf');
    const upload = await call('POST', `/api/landlord/vehicles/${vehicleId}/documents`, { as: landlord, form });
    assert.equal(upload.status, 404);
    for (const url of [`/api/admin/vehicles/${vehicleId}/documents`, '/api/admin/documents/1']) {
      assert.equal((await call('GET', url, { as: admin })).status, 404);
    }
    const photos = new FormData();
    photos.append('photos', new Blob([PDF], { type: 'image/png' }), 'fake.png');
    assert.equal((await call('POST', `/api/landlord/vehicles/${vehicleId}/photos`, { as: landlord, form: photos })).status, 400);
  });

  await t.test('каталог: фільтри, картка', async () => {
    // Поточна точка API повертає масив, фільтрацію та сортування виконує клієнт.
    const { defaultFilters, applyFilters, sortModels } = await import('../../../frontend/src/domain/catalog/filters.js');
    const catalog = await call('GET', '/api/catalog');
    expectOk(catalog);
    const has = filters => applyFilters(catalog.body, { ...defaultFilters, ...filters }).some(m => m.id === vehicleId);
    assert.ok(has({ types: ['bike'], ranges: ['mid'], options: ['rack'], maxLoad: 100, price: [0, 300] }));
    assert.ok(!has({ types: ['moped'] }));
    assert.ok(!has({ ranges: ['long'] }));
    assert.ok(!has({ price: [0, 200] }));
    assert.ok(!has({ options: ['childSeat'] }));
    assert.strictEqual(sortModels(catalog.body, 'newest')[0].id, vehicleId);
    assert.throws(() => parse(schemas.catalogQuery, { from: '2030-01-01T00:00:00Z' }), { status: 400 });
    const r = await call('GET', `/api/catalog/${vehicleId}`);
    expectOk(r);
    assert.strictEqual(r.body.name, 'Тестовий велосипед');
    assert.strictEqual(r.body.pricePerWeek, 1500);
    assert.strictEqual(r.body.photos.length, 2);
    assert.strictEqual(r.body.stationId, stationId);
    assert.ok(!('ownerEmail' in r.body) && !('email' in r.body));
  });

  await t.test('адміністратор публікує власний транспорт і проводить оренду без зміни ролі', async () => {
    const post = (url, body = {}, as = admin) => call('POST', '/api/' + url, { as, body });
    const get = url => call('GET', '/api/' + url, { as: admin });
    const place = { name: 'Видача', address: 'Тестова 1-' + sfx, latitude: 49.84, longitude: 24.03 };
    const station = await post('landlord/stations', place);
    expectOk(station, 201);
    const currentStationId = station.body.id;
    assert.equal((await database.query('SELECT owner_id FROM rental_stations WHERE id=$1', [currentStationId])).rows[0].owner_id, admin.id);
    const shared = await post('admin/stations', { ...place, address: 'Платформа 2-' + sfx });
    expectOk(shared, 201);
    assert.equal((await database.query('SELECT owner_id FROM rental_stations WHERE id=$1', [shared.body.id])).rows[0].owner_id, null);
    const input = { type: 'ebike', brand: 'Test', model: 'Admin-' + sfx, currentStationId,
      options: { powerWatts: 250, rangeKm: 50, maxSpeedKmh: 25, maxPayloadKg: 100, batteryType: 'removable' }, tariffs: { priceDay: 320 } };
    assert.equal((await post('landlord/vehicles', input, tenant)).status, 403);
    const created = await post('landlord/vehicles', input);
    expectOk(created, 201);
    const id = created.body.id;
    const path = 'landlord/vehicles/' + id;
    expectOk(await get(path));
    assert.equal((await get('landlord/vehicles/' + vehicleId)).status, 404);
    assert.equal((await call('GET', '/api/' + path, { as: landlord })).status, 404);
    const form = new FormData();
    form.append('photos', new Blob([PNG], { type: 'image/png' }), 'bike.png');
    expectOk(await call('POST', '/api/' + path + '/photos', { as: admin, form }), 201);
    const item = await call('GET', '/api/catalog/' + id);
    expectOk(item);
    assert.equal(item.body.photos.length, 1);
    const start = Date.now() - 30000;
    const request = { vehicleId: id, rentalType: 'daily', startAt: new Date(start).toISOString(),
      endAt: new Date(start + 86400000).toISOString(), acceptsDriverRequirements: true };
    assert.equal((await post('bookings', request)).status, 403);
    const booked = await post('bookings', request, tenant);
    expectOk(booked, 201);
    assert.equal(booked.body.status, 'pending');
    assert.equal(booked.body.amounts.total, 320);
    const route = 'bookings/' + booked.body.id;
    assert.equal((await post('landlord/' + route + '/confirm', {}, landlord)).status, 404);
    assert.equal((await post('landlord/' + route + '/confirm')).body.status, 'active');
    expectOk(await post('landlord/' + route + '/handover'));
    assert.equal((await post(route + '/complete')).body.status, 'completed');
    expectOk(await post(path + '/status', { status: 'retired' }));
    assert.equal((await get('auth/me')).body.role, 'admin');
    expectOk(await get('admin/users'));
  });

  const day = 86_400_000;
  const iso = (ms) => new Date(ms).toISOString();
  const now = Date.now();

  await t.test('розрахунок вартості (доба/тиждень/година)', async () => {
    const quote = (rentalType, hours, extra = {}) => call('POST', '/api/quote', { body: { vehicleId, rentalType, startAt: iso(now + 3_600_000), endAt: iso(now + 3_600_000 + hours * 3_600_000), ...extra } });
    let r = await quote('daily', 72); expectOk(r); assert.strictEqual(r.body.rentalAmount, 900);
    r = await quote('daily', 168); assert.strictEqual(r.body.rentalAmount, 1500, 'тиждень дешевший за 7 діб');
    r = await quote('daily', 192); assert.strictEqual(r.body.rentalAmount, 1800, 'тиждень + доба');
    r = await quote('hourly', 3); assert.strictEqual(r.body.rentalAmount, 150);
    r = await quote('hourly', 10); assert.strictEqual(r.body.rentalAmount, 300, 'погодинно не дорожче за добу');
    r = await quote('hourly', 30); assert.strictEqual(r.status, 400);
    r = await quote('long_term', 240); assert.strictEqual(r.status, 400, 'довгострокова від 30 днів');
    r = await quote('daily', 48, { accessories: [{ accessoryId: 4, quantity: 1 }, { accessoryId: 1, quantity: 2 }] });
    expectOk(r); // страховка 80/доба * 2 + шолом 50 * 2
    assert.strictEqual(r.body.accessoriesAmount, 260);
    assert.strictEqual(r.body.totalAmount, 600 + 260);
    assert.ok(!('payNow' in r.body), 'публічний розрахунок не стягує заставу');
    assert.strictEqual(r.body.available, true);
  });

  let bookingId;
  await t.test('бронювання: створення, конфлікт, підтвердження', async () => {
    const start = now - 60_000; // уже розпочалась, щоб можна було завершити
    const body = { vehicleId, rentalType: 'daily', startAt: iso(start), endAt: iso(start + 2 * day), acceptsDriverRequirements: true, accessories: [{ accessoryId: 1, quantity: 1 }] };

    assert.strictEqual((await call('POST', '/api/bookings', { as: tenant, body: { ...body, acceptsDriverRequirements: false } })).status, 400);
    assert.strictEqual((await call('POST', '/api/bookings', { as: landlord, body })).status, 403, 'не можна орендувати своє');
    assert.strictEqual((await call('POST', '/api/bookings', { body })).status, 401);

    let r = await call('POST', '/api/bookings', { as: tenant, body });
    expectOk(r, 201); bookingId = r.body.id;
    assert.strictEqual(r.body.status, 'pending');
    assert.strictEqual(r.body.amounts.rental, 600);
    assert.strictEqual(r.body.amounts.accessories, 50);
    assert.strictEqual(r.body.amounts.total, 650);
    assert.strictEqual(r.body.amounts.deposit, 0);
    assert.strictEqual(r.body.deposit, null);
    assert.strictEqual(r.body.landlord.phone, null, 'контакти приховані до підтвердження');

    // той самий період іншим орендарем
    r = await call('POST', '/api/bookings', { as: tenant2, body });
    assert.strictEqual(r.status, 409);

    // у каталозі за ці дати транспорт зайнятий
    const { availableFor } = await import('../../../frontend/src/domain/catalog/availability.js');
    r = await call('GET', '/api/catalog');
    const booked = r.body.find(m => m.id === vehicleId);
    assert.strictEqual(availableFor(booked, iso(start), 24), false);
    assert.strictEqual(availableFor(booked, iso(start + 2 * day), 24), true);

    // підтвердити може лише орендодавець цього транспорту
    assert.strictEqual((await call('POST', `/api/landlord/bookings/${bookingId}/confirm`, { as: tenant })).status, 403);
    assert.strictEqual((await call('GET', `/api/bookings/${bookingId}`, { as: tenant2 })).status, 404, 'чужа бронь не розкривається');
    r = await call('POST', `/api/landlord/bookings/${bookingId}/confirm`, { as: landlord });
    expectOk(r); assert.strictEqual(r.body.status, 'active');
    assert.strictEqual((await call('POST', `/api/landlord/bookings/${bookingId}/confirm`, { as: landlord })).status, 409, 'повторно не можна');
  });

  await t.test('продовження оренди', async () => {
    const st = (await call('GET', `/api/bookings/${bookingId}`, { as: tenant })).body;
    // після неї уже зайнято іншим орендарем? ні: продовжуємо на добу
    let r = await call('POST', `/api/bookings/${bookingId}/extend`, { as: tenant, body: { endAt: iso(new Date(st.endAt).getTime() + day) } });
    expectOk(r); assert.strictEqual(r.body.amounts.rental, 900); // 3 доби
    r = await call('POST', `/api/bookings/${bookingId}/extend`, { as: tenant, body: { endAt: iso(new Date(st.endAt).getTime()) } });
    assert.strictEqual(r.status, 400, 'нова дата має бути пізніше');
    r = await call('POST', `/api/bookings/${bookingId}/extend`, { as: landlord, body: { endAt: iso(now + 10 * day) } });
    assert.strictEqual(r.status, 403);
  });

  await t.test('завершення, відгуки, рейтинг, застава', async () => {
    // Відгуки і застави залишились на рівні сервісів. Їх не реєструємо як HTTP-маршрути.
    const reviews = new CreateReview({ bookingRepository });
    const review = (user, rating, comment) => reviews.execute({ user, id: bookingId, ...parse(schemas.review, { rating, comment }) });
    await assert.rejects(review(tenant, 5), { status: 409 }, 'відгук лише після завершення');
    const complete = `/api/bookings/${bookingId}/complete`;
    assert.strictEqual((await call('POST', complete, { as: tenant })).status, 403);
    assert.strictEqual((await call('POST', complete, { as: landlord })).status, 409);
    const handover = `/api/landlord/bookings/${bookingId}/handover`;
    assert.strictEqual((await call('POST', handover, { as: tenant })).status, 403);
    let r = await call('POST', handover, { as: landlord });
    expectOk(r);
    assert.ok(r.body.handedOverAt);
    assert.strictEqual((await call('POST', handover, { as: landlord })).status, 409);
    assert.strictEqual((await call('POST', `/api/bookings/${bookingId}/cancel`, { as: tenant })).status, 409);
    r = await call('POST', complete, { as: landlord });
    expectOk(r);
    assert.strictEqual(r.body.status, 'completed');
    assert.ok(r.body.returnedAt);
    assert.ok(r.body.landlord.phone === null || typeof r.body.landlord.phone === 'string');

    // транспорт знову вільний для нових бронювань
    r = await call('POST', '/api/quote', { body: { vehicleId, rentalType: 'daily', startAt: iso(now + 3_600_000), endAt: iso(now + day + 3_600_000) } });
    assert.strictEqual(r.body.available, true);

    assert.strictEqual((await review(tenant, 5, 'Чудово')).rating, 5);
    await assert.rejects(review(tenant, 4), { code: '23505' }, 'один відгук від сторони');
    assert.strictEqual((await review(landlord, 4)).rating, 4);
    assert.throws(() => review(tenant, 9), { status: 400 });
    const rating = await database.query('SELECT rating_as_landlord, reviews_count_as_landlord FROM users WHERE id=$1', [landlord.id]);
    assert.strictEqual(rating.rows[0].rating_as_landlord, 5);
    assert.strictEqual(rating.rows[0].reviews_count_as_landlord, 1);

    // Нові бронювання не створюють застав. Перевіряємо сумісність зі старими записами.
    await database.query('INSERT INTO deposits (booking_id, amount) VALUES ($1,2000)', [bookingId]);
    const deposits = new ManageDeposit({ bookingRepository });
    const owner = { user: landlord, id: bookingId };
    await assert.rejects(deposits.release({ user: tenant, id: bookingId }), { status: 403 });
    await assert.rejects(deposits.capture({ ...owner, amount: 5000, reason: 'Подряпини' }), { status: 400 });
    const result = await deposits.capture({ ...owner, amount: 500, reason: 'Подряпини на корпусі' });
    assert.strictEqual(result.deposit.status, 'captured');
    assert.strictEqual(result.deposit.capturedAmount, 500);
    await assert.rejects(deposits.release(owner), { status: 409 });

    // аналітика та календар
    r = await call('GET', '/api/landlord/analytics', { as: landlord });
    expectOk(r); assert.strictEqual(r.body.rentalsCount, 1); assert.strictEqual(r.body.rentalIncome, 950);
    assert.strictEqual(r.body.depositCaptured, 500);
    r = await call('GET', `/api/landlord/calendar?from=${encodeURIComponent(iso(now - 5 * day))}&to=${encodeURIComponent(iso(now + 10 * day))}`, { as: landlord });
    expectOk(r); assert.ok(r.body.length >= 1);

    r = await call('GET', '/api/bookings?status=completed', { as: tenant });
    expectOk(r); assert.ok(r.body.items.some((b) => b.id === bookingId));
    r = await call('GET', '/api/landlord/bookings', { as: landlord });
    expectOk(r); assert.ok(r.body.total >= 1);
  });

  await t.test('скасування та автоматичне прострочення', async () => {
    const mk = async (offsetDays) => (await call('POST', '/api/bookings', { as: tenant, body: {
      vehicleId, rentalType: 'daily', startAt: iso(now + offsetDays * day), endAt: iso(now + (offsetDays + 1) * day), acceptsDriverRequirements: true } }));
    let r = await mk(5); expectOk(r, 201);
    const id1 = r.body.id;
    await database.query('INSERT INTO deposits (booking_id, amount) VALUES ($1,2000)', [id1]);
    assert.equal((await bookingRepository.findById(id1)).deposit.status, 'pending');
    r = await call('POST', `/api/bookings/${id1}/cancel`, { as: tenant, body: {} });
    expectOk(r); assert.strictEqual(r.body.status, 'cancelled'); assert.strictEqual(r.body.deposit.status, 'expired');
    assert.strictEqual((await call('POST', `/api/bookings/${id1}/cancel`, { as: tenant, body: {} })).status, 409);

    // освободжений період можна забронювати знову
    r = await mk(5); expectOk(r, 201);
    const id2 = r.body.id;
    // орендодавець скасовує лише з причиною
    assert.strictEqual((await call('POST', `/api/bookings/${id2}/cancel`, { as: landlord, body: {} })).status, 400);
    expectOk(await call('POST', `/api/bookings/${id2}/cancel`, { as: landlord, body: { reason: 'Транспорт у ремонті' } }));

    r = await mk(8); expectOk(r, 201);
    const id3 = r.body.id;
    await database.query("UPDATE bookings SET expires_at = now() - interval '1 minute' WHERE id = $1", [id3]);
    assert.strictEqual((await call('POST', `/api/landlord/bookings/${id3}/confirm`, { as: landlord })).status, 409, 'прострочену не підтвердити');
    assert.ok((await expirePending.execute()) >= 1);
    r = await call('GET', `/api/bookings/${id3}`, { as: tenant });
    assert.strictEqual(r.body.status, 'cancelled');

    // історія статусів веде тригер; actor виставлений
    const h = await database.query('SELECT to_status, changed_by FROM booking_status_history WHERE booking_id = $1 ORDER BY id', [id1]);
    assert.deepStrictEqual(h.rows.map((x) => x.to_status), ['pending', 'cancelled']);
    assert.strictEqual(h.rows[1].changed_by, tenant.id);
  });

  await t.test('статус транспорту, редагування, повторна модерація', async () => {
    let r = await call('POST', `/api/landlord/vehicles/${vehicleId}/status`, { as: landlord, body: { status: 'maintenance' } });
    expectOk(r);
    assert.ok(!(await call('GET', '/api/catalog')).body.some((i) => i.id === vehicleId), 'на ТО: не в каталозі');
    expectOk(await call('POST', `/api/landlord/vehicles/${vehicleId}/status`, { as: landlord, body: { status: 'free' } }));

    r = await call('POST', `/api/landlord/vehicles/${vehicleId}/tariffs`, { as: landlord, body: { priceDay: 350, depositAmount: 1000 } });
    expectOk(r);
    assert.strictEqual((await call('GET', `/api/catalog/${vehicleId}`)).body.pricePerDay, 350, 'тарифи не вимагають модерації');

    r = await call('POST', `/api/landlord/vehicles/${vehicleId}`, { as: landlord, body: { options: { powerWatts: 500 } } });
    expectOk(r); assert.strictEqual(r.body.sentToModeration, false);
    assert.strictEqual(r.body.vehicle.requiresLicense, true, 'потужність > порогу: потрібне посвідчення');
    assert.equal(r.body.vehicle.moderationStatus, 'published');
    assert.equal((await call('GET', `/api/catalog/${vehicleId}`)).body.requiresLicense, true);
    assert.equal((await call('POST', `/api/admin/vehicles/${vehicleId}/approve`, { as: admin })).status, 409);

    expectOk(await call('POST', `/api/admin/vehicles/${vehicleId}/block`, { as: admin, body: { reason: 'Скарга' } }));
    assert.strictEqual((await call('GET', `/api/catalog/${vehicleId}`)).status, 404);
    expectOk(await call('POST', `/api/admin/vehicles/${vehicleId}/unblock`, { as: admin }));
    expectOk(await call('GET', `/api/catalog/${vehicleId}`));
  });

  await t.test('чорний список', async () => {
    let r = await call('POST', `/api/admin/users/${tenant2.id}/blacklist`, { as: admin, body: { blocked: true, reason: 'Порушення правил' } });
    expectOk(r);
    assert.strictEqual((await call('GET', '/api/auth/me', { as: tenant2 })).status, 403);
    assert.strictEqual((await call('POST', `/api/admin/users/${admin.id}/blacklist`, { as: admin, body: { blocked: true, reason: 'x1y' } })).status, 400);
    r = await call('GET', '/api/admin/users?blacklisted=true', { as: admin });
    assert.ok(r.body.items.some((u) => u.id === tenant2.id));
    expectOk(await call('POST', `/api/admin/users/${tenant2.id}/blacklist`, { as: admin, body: { blocked: false, reason: 'Помилково' } }));
    expectOk(await call('GET', '/api/auth/me', { as: tenant2 }));
  });

  await t.test('IoT телеметрія та легасі-ендпоінти', async () => {
    expectOk(await call('POST', `/api/landlord/vehicles/${vehicleId}`, { as: landlord, body: { gpsDeviceId: 'dev-' + sfx } }));
    // Як і застави, телеметрія існує в сервісі без публічного маршруту.
    const telemetry = new ReportTelemetry({ landlordRepository: new PgLandlordRepository({ database }) });
    const authorize = deviceAuth(config.iotApiKey);
    const authorizeDevice = key => new Promise((resolve, reject) =>
      authorize({ headers: { 'x-device-key': key } }, {}, err => err ? reject(err) : resolve()));
    await assert.rejects(authorizeDevice(), { status: 401 });
    await authorizeDevice('device-secret');
    const tel = { gpsDeviceId: 'dev-' + sfx, batteryLevelPct: 77, latitude: 49.84, longitude: 24.03 };
    await telemetry.execute(parse(schemas.telemetry, tel));
    await assert.rejects(telemetry.execute({ ...tel, gpsDeviceId: 'unknown' }), { status: 404 });

    const r = await call('GET', '/api/vehicles');
    expectOk(r);
    const mine = r.body.find((v) => v.id === vehicleId);
    assert.ok(mine, 'транспорт на карті');
    assert.strictEqual(mine.batteryLevel, 77);
    assert.strictEqual(mine.status, 'available');

    const popular = await call('GET', '/api/models/popular?limit=3');
    expectOk(popular); assert.ok(Array.isArray(popular.body));
    expectOk(await call('GET', '/api/stations'));
    expectOk(await call('GET', '/api/accessories'));
  });

  await t.test('профіль та ролі', async () => {
    let r = await call('POST', '/api/auth/profile', { as: tenant, body: { phone: '+38099' + String(Math.floor(Math.random() * 1e7)).padStart(7, '0'), preferredLang: 'en' } });
    expectOk(r); assert.strictEqual(r.body.preferredLang, 'en');
    r = await call('POST', '/api/auth/profile', { as: tenant, body: { phone: 'abc' } });
    assert.strictEqual(r.status, 400);
    r = await call('POST', '/api/auth/profile', { as: tenant, body: { role: 'admin' } });
    assert.strictEqual(r.status, 400, 'роль через профіль не змінити');
    r = await call('POST', '/api/auth/landlord', { as: tenant });
    expectOk(r); assert.strictEqual(r.body.role, 'landlord');
    assert.strictEqual((await call('POST', '/api/auth/google', { body: { idToken: 'bad' } })).status, 400);
    assert.strictEqual((await call('GET', '/api/nope')).status, 404);
    assert.strictEqual((await call('GET', '/api/bookings/abc', { as: tenant })).status, 400);
    const logout = await call('POST', '/api/auth/logout', { as: tenant });
    expectOk(logout, 204);
    assert.match(logout.cookie, /^rebi_session=;.*1970/);
    assert.equal((await call('GET', '/api/auth/me', { as: { cookie: logout.cookie.split(';')[0] } })).status, 401);
  });
});
