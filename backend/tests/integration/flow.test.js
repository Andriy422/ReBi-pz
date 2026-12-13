// Інтеграційний тест повного сценарію. Потрібна БД зі схемою init.sql:
//   TEST_DATABASE_URL=postgres://user:pass@localhost:5432/db npm run test:integration
const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const path = require('path');
const fs = require('fs');
const { loadConfig } = require('../../src/config');
const { build } = require('../../src/main');

const DB = process.env.TEST_DATABASE_URL;
const skip = DB ? false : 'TEST_DATABASE_URL не задано';

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]);
const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(64)]);

test('повний сценарій оренди', { skip }, async (t) => {
  const uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rebi-'));
  const config = loadConfig({
    NODE_ENV: 'test', DATABASE_URL: DB, JWT_SECRET: 'x'.repeat(40), DEV_AUTH: 'true',
    UPLOAD_DIR: uploadDir, IOT_API_KEY: 'device-secret',
  });
  const { app, database, expirePending } = build(config);
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => { server.close(); await database.close(); fs.rmSync(uploadDir, { recursive: true, force: true }); });

  const call = async (method, url, { token, body, form, headers = {} } = {}) => {
    const h = { ...headers };
    if (token) h.authorization = `Bearer ${token}`;
    let payload;
    if (form) payload = form;
    else if (body !== undefined) { h['content-type'] = 'application/json'; payload = JSON.stringify(body); }
    const res = await fetch(base + url, { method, headers: h, body: payload });
    const text = await res.text();
    let json; try { json = JSON.parse(text); } catch { json = text; }
    return { status: res.status, body: json };
  };
  const expectOk = (r, status = 200) => assert.strictEqual(r.status, status, JSON.stringify(r.body));

  const sfx = Math.random().toString(36).slice(2, 8);
  const login = async (role, name) => {
    const r = await call('POST', '/api/auth/dev-login', { body: { email: `${name.toLowerCase().replace(/\s+/g, "-")}-${sfx}@test.rebi`, role, fullName: name } });
    expectOk(r);
    return { token: r.body.token, id: r.body.user.id };
  };
  const admin = await login('admin', 'Admin');
  const landlord = await login('landlord', 'Landlord Lviv');
  const tenant = await login('tenant', 'Tenant One');
  const tenant2 = await login('tenant', 'Tenant Two');

  await t.test('health, 401/403', async () => {
    expectOk(await call('GET', '/api/health'));
    assert.strictEqual((await call('GET', '/api/auth/me')).status, 401);
    assert.strictEqual((await call('GET', '/api/landlord/vehicles', { token: tenant.token })).status, 403);
    assert.strictEqual((await call('GET', '/api/admin/users', { token: landlord.token })).status, 403);
    assert.strictEqual((await call('POST', '/api/auth/google', { body: { idToken: 'fake-token-123' } })).status, 503);
  });

  let stationId, vehicleId;
  await t.test('орендодавець: станція та транспорт', async () => {
    let r = await call('POST', '/api/landlord/stations', { token: landlord.token, body: { name: 'Центр', address: 'пл. Ринок 1', latitude: 49.8419, longitude: 24.0316 } });
    expectOk(r, 201); stationId = r.body.id;

    // валідація
    r = await call('POST', '/api/landlord/vehicles', { token: landlord.token, body: { type: 'ebike' } });
    assert.strictEqual(r.status, 400); assert.ok(r.body.details.length > 0);

    r = await call('POST', '/api/landlord/vehicles', { token: landlord.token, body: {
      type: 'ebike', brand: 'Xiaomi', model: 'Test-' + sfx, year: 2023, titleUa: 'Тестовий велосипед', titleEn: 'Test bike',
      currentStationId: stationId, minDriverAge: 12,
      options: { rangeKm: 60, maxSpeedKmh: 25, maxPayloadKg: 100, powerWatts: 250, batteryType: 'removable', hasLuggageRack: true },
      tariffs: { priceHour: 50, priceDay: 300, priceWeek: 1500, depositAmount: 2000 },
    } });
    expectOk(r, 201); vehicleId = r.body.id;
    assert.strictEqual(r.body.moderationStatus, 'pending');
    assert.strictEqual(r.body.minDriverAge, 14, 'мінімальний вік для велосипеда 14');
    assert.strictEqual(r.body.requiresLicense, false);

    // чужа станція/транспорт недоступні
    r = await call('GET', `/api/landlord/vehicles/${vehicleId}`, { token: (await login('landlord', 'Other')).token });
    assert.strictEqual(r.status, 404);
  });

  await t.test('фото та документи (перевірка реального типу файлу)', async () => {
    let f = new FormData(); f.append('photos', new Blob([Buffer.from('not an image at all, just text')], { type: 'image/png' }), 'fake.png');
    let r = await call('POST', `/api/landlord/vehicles/${vehicleId}/photos`, { token: landlord.token, form: f });
    assert.strictEqual(r.status, 400, 'підроблений PNG має відхилятись');

    f = new FormData(); f.append('photos', new Blob([PNG], { type: 'image/png' }), 'a.png');
    r = await call('POST', `/api/landlord/vehicles/${vehicleId}/photos`, { token: landlord.token, form: f });
    expectOk(r, 201); assert.strictEqual(r.body[0].isCover, true);
    const photo = await fetch(base + r.body[0].url);
    assert.strictEqual(photo.status, 200);

    // схвалення без документів неможливе
    r = await call('POST', `/api/admin/vehicles/${vehicleId}/approve`, { token: admin.token });
    assert.strictEqual(r.status, 409);

    f = new FormData(); f.append('docType', 'purchase_receipt'); f.append('file', new Blob([PDF], { type: 'application/pdf' }), 'check.pdf');
    r = await call('POST', `/api/landlord/vehicles/${vehicleId}/documents`, { token: landlord.token, form: f });
    expectOk(r, 201);
  });

  await t.test('модерація: до схвалення транспорту в каталозі немає', async () => {
    let r = await call('GET', `/api/catalog/${vehicleId}`);
    assert.strictEqual(r.status, 404);
    r = await call('GET', '/api/admin/moderation/queue', { token: admin.token });
    expectOk(r); assert.ok(r.body.items.some((i) => i.id === vehicleId));

    r = await call('POST', `/api/admin/vehicles/${vehicleId}/reject`, { token: admin.token, body: { comment: 'Нечітке фото' } });
    expectOk(r);
    r = await call('POST', `/api/admin/vehicles/${vehicleId}/approve`, { token: admin.token });
    expectOk(r);

    const docs = await call('GET', `/api/admin/vehicles/${vehicleId}/documents`, { token: admin.token });
    expectOk(docs);
    const file = await fetch(`${base}/api/admin/documents/${docs.body[0].id}/file`, { headers: { authorization: `Bearer ${admin.token}` } });
    assert.strictEqual(file.status, 200);
    assert.strictEqual(file.headers.get('content-type').startsWith('application/pdf'), true);
    assert.strictEqual((await call('GET', `/api/admin/documents/${docs.body[0].id}/file`, { token: landlord.token })).status, 403);
  });

  await t.test('каталог: фільтри, картка', async () => {
    const q = (s) => call('GET', `/api/catalog?${s}`);
    const has = (r) => r.body.items.some((i) => i.id === vehicleId);
    let r = await q('type=ebike&range=40-70&luggageRack=true&maxPriceWeek=1500&minPayload=100');
    expectOk(r); assert.ok(has(r));
    assert.ok(!has(await q('type=emoped')));
    assert.ok(!has(await q('range=70plus')));
    assert.ok(!has(await q('maxPriceWeek=1000')));
    assert.ok(!has(await q('childSeat=true')));
    assert.strictEqual((await q('from=2030-01-01T00:00:00Z')).status, 400);
    r = await call('GET', `/api/catalog/${vehicleId}?lang=en`);
    expectOk(r);
    assert.strictEqual(r.body.title, 'Test bike');
    assert.strictEqual(r.body.prices.week, 1500);
    assert.strictEqual(r.body.photos.length, 1);
    assert.strictEqual(r.body.station.id, stationId);
    assert.ok(!('ownerEmail' in r.body) && !('email' in r.body));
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
    assert.strictEqual(r.body.payNow, 600 + 260 + 2000);
    assert.strictEqual(r.body.available, true);
  });

  let bookingId;
  await t.test('бронювання: створення, конфлікт, підтвердження', async () => {
    const start = now - 60_000; // уже розпочалась, щоб можна було завершити
    const body = { vehicleId, rentalType: 'daily', startAt: iso(start), endAt: iso(start + 2 * day), acceptsDriverRequirements: true, accessories: [{ accessoryId: 1, quantity: 1 }] };

    assert.strictEqual((await call('POST', '/api/bookings', { token: tenant.token, body: { ...body, acceptsDriverRequirements: false } })).status, 400);
    assert.strictEqual((await call('POST', '/api/bookings', { token: landlord.token, body })).status, 403, 'не можна орендувати своє');
    assert.strictEqual((await call('POST', '/api/bookings', { body })).status, 401);

    let r = await call('POST', '/api/bookings', { token: tenant.token, body });
    expectOk(r, 201); bookingId = r.body.id;
    assert.strictEqual(r.body.status, 'pending');
    assert.strictEqual(r.body.amounts.rental, 600);
    assert.strictEqual(r.body.amounts.accessories, 50);
    assert.strictEqual(r.body.amounts.total, 650);
    assert.strictEqual(r.body.amounts.deposit, 2000);
    assert.strictEqual(r.body.deposit.status, 'pending');
    assert.strictEqual(r.body.landlord.phone, null, 'контакти приховані до підтвердження');

    // той самий період іншим орендарем
    r = await call('POST', '/api/bookings', { token: tenant2.token, body });
    assert.strictEqual(r.status, 409);

    // у каталозі за ці дати транспорт зайнятий
    r = await call('GET', `/api/catalog?from=${encodeURIComponent(iso(start))}&to=${encodeURIComponent(iso(start + day))}`);
    assert.ok(!r.body.items.some((i) => i.id === vehicleId));

    // підтвердити може лише орендодавець цього транспорту
    assert.strictEqual((await call('POST', `/api/landlord/bookings/${bookingId}/confirm`, { token: tenant.token })).status, 403);
    assert.strictEqual((await call('GET', `/api/bookings/${bookingId}`, { token: tenant2.token })).status, 404, 'чужа бронь не розкривається');
    r = await call('POST', `/api/landlord/bookings/${bookingId}/confirm`, { token: landlord.token });
    expectOk(r); assert.strictEqual(r.body.status, 'active');
    assert.strictEqual((await call('POST', `/api/landlord/bookings/${bookingId}/confirm`, { token: landlord.token })).status, 409, 'повторно не можна');
  });

  await t.test('продовження оренди', async () => {
    const st = (await call('GET', `/api/bookings/${bookingId}`, { token: tenant.token })).body;
    // після неї уже зайнято іншим орендарем? ні: продовжуємо на добу
    let r = await call('POST', `/api/bookings/${bookingId}/extend`, { token: tenant.token, body: { endAt: iso(new Date(st.endAt).getTime() + day) } });
    expectOk(r); assert.strictEqual(r.body.amounts.rental, 900); // 3 доби
    r = await call('POST', `/api/bookings/${bookingId}/extend`, { token: tenant.token, body: { endAt: iso(new Date(st.endAt).getTime()) } });
    assert.strictEqual(r.status, 400, 'нова дата має бути пізніше');
    r = await call('POST', `/api/bookings/${bookingId}/extend`, { token: landlord.token, body: { endAt: iso(now + 10 * day) } });
    assert.strictEqual(r.status, 403);
  });

  await t.test('завершення, відгуки, рейтинг, застава', async () => {
    let r = await call('POST', `/api/bookings/${bookingId}/reviews`, { token: tenant.token, body: { rating: 5 } });
    assert.strictEqual(r.status, 409, 'відгук лише після завершення');

    r = await call('POST', `/api/bookings/${bookingId}/complete`, { token: tenant.token });
    expectOk(r); assert.strictEqual(r.body.status, 'completed');
    assert.ok(r.body.landlord.phone === null || typeof r.body.landlord.phone === 'string');

    // транспорт знову вільний для нових бронювань
    r = await call('POST', '/api/quote', { body: { vehicleId, rentalType: 'daily', startAt: iso(now + 3_600_000), endAt: iso(now + day + 3_600_000) } });
    assert.strictEqual(r.body.available, true);

    r = await call('POST', `/api/bookings/${bookingId}/reviews`, { token: tenant.token, body: { rating: 5, comment: 'Чудово' } });
    expectOk(r, 201);
    assert.strictEqual((await call('POST', `/api/bookings/${bookingId}/reviews`, { token: tenant.token, body: { rating: 4 } })).status, 409, 'один відгук від сторони');
    expectOk(await call('POST', `/api/bookings/${bookingId}/reviews`, { token: landlord.token, body: { rating: 4 } }), 201);
    assert.strictEqual((await call('POST', `/api/bookings/${bookingId}/reviews`, { token: tenant.token, body: { rating: 9 } })).status, 400);

    r = await call('GET', `/api/catalog/${vehicleId}`);
    assert.strictEqual(r.body.landlordRating.value, 5);
    assert.strictEqual(r.body.landlordRating.count, 1);

    // застава: орендар не може, перевищення суми не можна
    assert.strictEqual((await call('POST', `/api/landlord/bookings/${bookingId}/deposit/release`, { token: tenant.token })).status, 403);
    r = await call('POST', `/api/landlord/bookings/${bookingId}/deposit/capture`, { token: landlord.token, body: { amount: 5000, reason: 'Подряпини' } });
    assert.strictEqual(r.status, 400);
    r = await call('POST', `/api/landlord/bookings/${bookingId}/deposit/capture`, { token: landlord.token, body: { amount: 500, reason: 'Подряпини на корпусі' } });
    expectOk(r); assert.strictEqual(r.body.deposit.status, 'captured'); assert.strictEqual(r.body.deposit.capturedAmount, 500);
    assert.strictEqual((await call('POST', `/api/landlord/bookings/${bookingId}/deposit/release`, { token: landlord.token })).status, 409);

    // аналітика та календар
    r = await call('GET', '/api/landlord/analytics', { token: landlord.token });
    expectOk(r); assert.strictEqual(r.body.rentalsCount, 1); assert.strictEqual(r.body.rentalIncome, 950);
    assert.strictEqual(r.body.depositCaptured, 500);
    r = await call('GET', `/api/landlord/calendar?from=${encodeURIComponent(iso(now - 5 * day))}&to=${encodeURIComponent(iso(now + 10 * day))}`, { token: landlord.token });
    expectOk(r); assert.ok(r.body.length >= 1);

    r = await call('GET', '/api/bookings/my?status=completed', { token: tenant.token });
    expectOk(r); assert.ok(r.body.items.some((b) => b.id === bookingId));
    r = await call('GET', '/api/landlord/bookings', { token: landlord.token });
    expectOk(r); assert.ok(r.body.total >= 1);
  });

  await t.test('скасування та автоматичне прострочення', async () => {
    const mk = async (offsetDays) => (await call('POST', '/api/bookings', { token: tenant.token, body: {
      vehicleId, rentalType: 'daily', startAt: iso(now + offsetDays * day), endAt: iso(now + (offsetDays + 1) * day), acceptsDriverRequirements: true } }));
    let r = await mk(5); expectOk(r, 201);
    const id1 = r.body.id;
    r = await call('POST', `/api/bookings/${id1}/cancel`, { token: tenant.token, body: {} });
    expectOk(r); assert.strictEqual(r.body.status, 'cancelled'); assert.strictEqual(r.body.deposit.status, 'expired');
    assert.strictEqual((await call('POST', `/api/bookings/${id1}/cancel`, { token: tenant.token, body: {} })).status, 409);

    // освободжений період можна забронювати знову
    r = await mk(5); expectOk(r, 201);
    const id2 = r.body.id;
    // орендодавець скасовує лише з причиною
    assert.strictEqual((await call('POST', `/api/bookings/${id2}/cancel`, { token: landlord.token, body: {} })).status, 400);
    expectOk(await call('POST', `/api/bookings/${id2}/cancel`, { token: landlord.token, body: { reason: 'Транспорт у ремонті' } }));

    r = await mk(8); expectOk(r, 201);
    const id3 = r.body.id;
    await database.query("UPDATE bookings SET expires_at = now() - interval '1 minute' WHERE id = $1", [id3]);
    assert.strictEqual((await call('POST', `/api/landlord/bookings/${id3}/confirm`, { token: landlord.token })).status, 409, 'прострочену не підтвердити');
    assert.ok((await expirePending.execute()) >= 1);
    r = await call('GET', `/api/bookings/${id3}`, { token: tenant.token });
    assert.strictEqual(r.body.status, 'cancelled');

    // історія статусів веде тригер; actor виставлений
    const h = await database.query('SELECT to_status, changed_by FROM booking_status_history WHERE booking_id = $1 ORDER BY id', [id1]);
    assert.deepStrictEqual(h.rows.map((x) => x.to_status), ['pending', 'cancelled']);
    assert.strictEqual(h.rows[1].changed_by, tenant.id);
  });

  await t.test('статус транспорту, редагування, повторна модерація', async () => {
    let r = await call('PATCH', `/api/landlord/vehicles/${vehicleId}/status`, { token: landlord.token, body: { status: 'maintenance' } });
    expectOk(r);
    assert.ok(!(await call('GET', '/api/catalog')).body.items.some((i) => i.id === vehicleId), 'на ТО: не в каталозі');
    expectOk(await call('PATCH', `/api/landlord/vehicles/${vehicleId}/status`, { token: landlord.token, body: { status: 'free' } }));

    r = await call('PUT', `/api/landlord/vehicles/${vehicleId}/tariffs`, { token: landlord.token, body: { priceDay: 350, depositAmount: 1000 } });
    expectOk(r);
    assert.strictEqual((await call('GET', `/api/catalog/${vehicleId}`)).body.prices.day, 350, 'тарифи не вимагають модерації');

    r = await call('PUT', `/api/landlord/vehicles/${vehicleId}`, { token: landlord.token, body: { options: { powerWatts: 500 } } });
    expectOk(r); assert.strictEqual(r.body.sentToModeration, true);
    assert.strictEqual(r.body.vehicle.requiresLicense, true, 'потужність > порогу: потрібне посвідчення');
    assert.strictEqual((await call('GET', `/api/catalog/${vehicleId}`)).status, 404);
    expectOk(await call('POST', `/api/admin/vehicles/${vehicleId}/approve`, { token: admin.token }));

    expectOk(await call('POST', `/api/admin/vehicles/${vehicleId}/block`, { token: admin.token, body: { reason: 'Скарга' } }));
    assert.strictEqual((await call('GET', `/api/catalog/${vehicleId}`)).status, 404);
    expectOk(await call('POST', `/api/admin/vehicles/${vehicleId}/unblock`, { token: admin.token }));
    expectOk(await call('GET', `/api/catalog/${vehicleId}`));
  });

  await t.test('чорний список', async () => {
    let r = await call('POST', `/api/admin/users/${tenant2.id}/blacklist`, { token: admin.token, body: { blocked: true, reason: 'Порушення правил' } });
    expectOk(r);
    assert.strictEqual((await call('GET', '/api/auth/me', { token: tenant2.token })).status, 403);
    assert.strictEqual((await call('POST', `/api/admin/users/${admin.id}/blacklist`, { token: admin.token, body: { blocked: true, reason: 'x1y' } })).status, 400);
    r = await call('GET', '/api/admin/users?blacklisted=true', { token: admin.token });
    assert.ok(r.body.items.some((u) => u.id === tenant2.id));
    expectOk(await call('POST', `/api/admin/users/${tenant2.id}/blacklist`, { token: admin.token, body: { blocked: false, reason: 'Помилково' } }));
    expectOk(await call('GET', '/api/auth/me', { token: tenant2.token }));
  });

  await t.test('IoT телеметрія та легасі-ендпоінти', async () => {
    expectOk(await call('PUT', `/api/landlord/vehicles/${vehicleId}`, { token: landlord.token, body: { gpsDeviceId: 'dev-' + sfx } }));
    expectOk(await call('POST', `/api/admin/vehicles/${vehicleId}/approve`, { token: admin.token }).then((r) => (r.status === 409 ? { status: 200 } : r)));
    const tel = { gpsDeviceId: 'dev-' + sfx, batteryLevelPct: 77, latitude: 49.84, longitude: 24.03 };
    assert.strictEqual((await call('POST', '/api/iot/telemetry', { body: tel })).status, 401);
    assert.strictEqual((await call('POST', '/api/iot/telemetry', { body: tel, headers: { 'x-device-key': 'device-secret' } })).status, 204);
    assert.strictEqual((await call('POST', '/api/iot/telemetry', { body: { ...tel, gpsDeviceId: 'unknown' }, headers: { 'x-device-key': 'device-secret' } })).status, 404);

    const r = await call('GET', '/api/vehicles');
    expectOk(r);
    const mine = r.body.find((v) => v.id === vehicleId);
    assert.ok(mine, 'транспорт на карті');
    assert.strictEqual(mine.batteryLevel, 77);
    assert.strictEqual(mine.status, 'free');

    const popular = await call('GET', '/api/models/popular?limit=3');
    expectOk(popular); assert.ok(Array.isArray(popular.body));
    expectOk(await call('GET', '/api/stations'));
    expectOk(await call('GET', '/api/accessories'));
  });

  await t.test('профіль та ролі', async () => {
    let r = await call('PATCH', '/api/users/me', { token: tenant.token, body: { phone: '+38099' + String(Math.floor(Math.random() * 1e7)).padStart(7, '0'), preferredLang: 'en' } });
    expectOk(r); assert.strictEqual(r.body.preferredLang, 'en');
    r = await call('PATCH', '/api/users/me', { token: tenant.token, body: { phone: 'abc' } });
    assert.strictEqual(r.status, 400);
    r = await call('PATCH', '/api/users/me', { token: tenant.token, body: { role: 'admin' } });
    assert.strictEqual(r.status, 400, 'роль через профіль не змінити');
    r = await call('POST', '/api/users/me/become-landlord', { token: tenant.token });
    expectOk(r); assert.strictEqual(r.body.role, 'landlord');
    assert.strictEqual((await call('POST', '/api/auth/dev-login', { body: { email: 'bad' } })).status, 400);
    assert.strictEqual((await call('GET', '/api/nope')).status, 404);
    assert.strictEqual((await call('GET', '/api/bookings/abc', { token: tenant.token })).status, 400);
  });
});
