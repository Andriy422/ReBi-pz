const test = require('node:test');
const assert = require('node:assert');
const { sniffFileType } = require('../../src/infrastructure/storage/fileType');
const { mapError } = require('../../src/interfaces/http/createApp');
const { AppError } = require('../../src/domain/errors');
const { loadConfig } = require('../../src/config');
const { ListAvailableVehicles } = require('../../src/application/use-cases/ListAvailableVehicles');
const { ListPopularModels } = require('../../src/application/use-cases/ListPopularModels');
const { parsePeriod, resolveAccessories } = require('../../src/application/bookingQuote');
const { minDriverAgeFor, requiresLicense } = require('../../src/domain/rules');

test('визначення типу файлу за вмістом', () => {
  const pad = Buffer.alloc(20);
  assert.strictEqual(sniffFileType(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), pad])).ext, 'jpg');
  assert.strictEqual(sniffFileType(Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), pad])).ext, 'png');
  assert.strictEqual(sniffFileType(Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP'), pad])).ext, 'webp');
  assert.strictEqual(sniffFileType(Buffer.concat([Buffer.from('%PDF-1.7'), pad])).ext, 'pdf');
  assert.strictEqual(sniffFileType(Buffer.from('<?php echo 1; ?> some script content')), null);
  assert.strictEqual(sniffFileType(Buffer.from('short')), null);
});

test('мапінг помилок PostgreSQL', () => {
  assert.strictEqual(mapError({ code: '23P01' }).status, 409);
  assert.strictEqual(mapError({ code: '23505', constraint: 'users_phone_key' }).message, 'Цей номер телефону вже використовується');
  assert.strictEqual(mapError({ code: '23514', message: 'User 5 is blacklisted' }).status, 403);
  assert.strictEqual(mapError({ code: '23514', message: 'Vehicle 1 is not available for booking' }).status, 409);
  assert.strictEqual(mapError({ code: '22P02' }).status, 400);
  assert.strictEqual(mapError(new AppError(404, 'x')).status, 404);
  assert.strictEqual(mapError(new Error('boom')), null, 'невідомі помилки → 500 без деталей');
});

test('конфіг: обовʼязкові змінні та безпека production', () => {
  const base = { DATABASE_URL: 'postgres://x', JWT_SECRET: 'a'.repeat(40) };
  assert.throws(() => loadConfig({ JWT_SECRET: 'x' }), /DATABASE_URL/);
  assert.throws(() => loadConfig({ DATABASE_URL: 'x' }), /JWT_SECRET/);
  assert.strictEqual(loadConfig({ ...base, DEV_AUTH: 'true' }).devAuth, true);
  assert.strictEqual(loadConfig({ ...base, NODE_ENV: 'production', GOOGLE_CLIENT_ID: 'id', DEV_AUTH: 'true' }).devAuth, false, 'у production dev-вхід вимкнено примусово');
  assert.throws(() => loadConfig({ ...base, NODE_ENV: 'production' }), /GOOGLE_CLIENT_ID/);
  assert.throws(() => loadConfig({ DATABASE_URL: 'x', JWT_SECRET: 'short', NODE_ENV: 'production', GOOGLE_CLIENT_ID: 'id' }), /32/);
});

test('use-case: вільний транспорт та популярні моделі', async () => {
  const v = [{ id: 1 }];
  assert.deepStrictEqual(await new ListAvailableVehicles({ vehicleRepository: { findAvailable: async () => v } }).execute(), v);
  let got;
  const uc = new ListPopularModels({ vehicleModelRepository: { findPopular: async (l) => ((got = l), []) } });
  await uc.execute({ limit: 3 }); assert.strictEqual(got, 3);
  await uc.execute({ limit: 9999 }); assert.strictEqual(got, 50, 'ліміт обмежено');
  await uc.execute({ limit: 'abc' }); assert.strictEqual(got, 6);
});

test('період бронювання: перевірки', () => {
  const now = new Date('2030-01-01T10:00:00Z');
  const cfg = { maxRentalDays: 366, now };
  const iso = (ms) => new Date(now.getTime() + ms).toISOString();
  assert.doesNotThrow(() => parsePeriod({ startAt: iso(0), endAt: iso(3_600_000) }, cfg));
  assert.doesNotThrow(() => parsePeriod({ startAt: iso(-60_000), endAt: iso(3_600_000) }, cfg), 'допуск 5 хв');
  assert.throws(() => parsePeriod({ startAt: iso(-3_600_000), endAt: iso(3_600_000) }, cfg), /минулому/);
  assert.throws(() => parsePeriod({ startAt: iso(3_600_000), endAt: iso(0) }, cfg), /пізніше/);
  assert.throws(() => parsePeriod({ startAt: iso(0), endAt: iso(400 * 86_400_000) }, cfg), /Максимальний/);
  assert.throws(() => parsePeriod({ startAt: iso(400 * 86_400_000), endAt: iso(401 * 86_400_000) }, cfg), /наперед/);
});

test('аксесуари: дублі зводяться, невідомі відхиляються', () => {
  const rows = [{ id: 1, basePrice: 50, priceType: 'per_booking' }];
  const r = resolveAccessories([{ accessoryId: 1, quantity: 2 }, { accessoryId: 1, quantity: 1 }], rows);
  assert.strictEqual(r[0].quantity, 3);
  assert.throws(() => resolveAccessories([{ accessoryId: 9, quantity: 1 }], rows), { status: 400 });
});

test('вимоги до водія', () => {
  assert.strictEqual(minDriverAgeFor('ebike'), 14);
  assert.strictEqual(minDriverAgeFor('emoped'), 16);
  assert.strictEqual(requiresLicense(250, 250), false);
  assert.strictEqual(requiresLicense(251, 250), true);
});
