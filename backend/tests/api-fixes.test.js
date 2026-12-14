// Перевірки виправлень бекенда без запуску Postgres і Express (підроблена БД).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const { toCatalogItem, PgCatalogRepository } = require('../src/infrastructure/repositories/PgCatalogRepository');
const { PgVehicleRepository } = require('../src/infrastructure/repositories/PgVehicleRepository');
const { PgVehicleModelRepository } = require('../src/infrastructure/repositories/PgVehicleModelRepository');
const { GetCatalogItem } = require('../src/application/use-cases/GetCatalogItem');
const { CatalogController } = require('../src/interfaces/http/controllers/CatalogController');

const fakeDb = (rows) => {
  const calls = [];
  return { calls, query: async (text, params) => { calls.push({ text, params }); return { rows }; } };
};

const row = {
  id: 7, name: 'Rider X1', brand: 'Rider', type: 'ebike', min_driver_age: 14, available: true,
  range_km: 70, max_speed_kmh: 25, power_watts: 250, battery_capacity_wh: '768.0',
  max_payload_kg: 120, vehicle_weight_kg: '22.0', battery_type: 'non_removable',
  has_luggage_rack: true, has_child_seat: false, has_second_battery: true,
  price_day: '250.00', price_hour: '50.00', popularity: 3,
};

test('createApp: маршрути зареєстровані ДО 404 і лише один обробник помилок', () => {
  const src = fs.readFileSync(path.join(__dirname, '../src/interfaces/http/createApp.js'), 'utf8');
  const routes = src.indexOf("app.use('/api', createRoutes");
  const notFound = src.indexOf("res.status(404)");
  assert.ok(routes > 0 && notFound > 0, 'маршрути та 404 присутні');
  assert.ok(routes < notFound, 'маршрути мають бути перед 404');
  assert.strictEqual((src.match(/\(err, req, res, next\)/g) || []).length, 1, 'один обробник помилок');
});

test('backend/package.json містить helmet та express-rate-limit', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '../package.json'), 'utf8'));
  assert.ok(pkg.dependencies.helmet && pkg.dependencies['express-rate-limit']);
});

test('toCatalogItem: NUMERIC-рядки → числа, словник БД → API', () => {
  const dto = toCatalogItem(row);
  assert.strictEqual(dto.type, 'bike');
  assert.strictEqual(dto.batteryType, 'fixed');
  assert.deepStrictEqual(dto.options, ['rack', 'secondBattery']);
  assert.strictEqual(dto.pricePerDay, 250);
  assert.strictEqual(dto.pricePerHour, 50);
  assert.strictEqual(dto.weightKg, 22);
  assert.strictEqual(dto.batteryWh, 768);
  assert.strictEqual(dto.available, true);
});

test('PgCatalogRepository: findAll / findById', async () => {
  const db = fakeDb([row]);
  const repo = new PgCatalogRepository({ database: db });
  assert.strictEqual((await repo.findAll()).length, 1);
  assert.ok(db.calls[0].text.includes('GROUP BY'));

  const item = await repo.findById(7);
  assert.strictEqual(item.id, 7);
  const q = db.calls[1];
  assert.deepStrictEqual(q.params, [7]);
  assert.ok(q.text.indexOf('AND v.id = $1') < q.text.indexOf('GROUP BY'), 'умова по id стоїть до GROUP BY');

  assert.strictEqual(await new PgCatalogRepository({ database: fakeDb([]) }).findById(1), null);
});

test('PgVehicleRepository.findAvailable повертає Vehicle (раніше повертало undefined)', async () => {
  const repo = new PgVehicleRepository({
    database: fakeDb([{ id: 5, type: 'emoped', status: 'free', battery_level: 80, lat: '49.840000', lng: '24.030000' }]),
  });
  const list = await repo.findAvailable();
  assert.strictEqual(list.length, 1);
  assert.strictEqual(list[0].type, 'moped');
  assert.strictEqual(list[0].status, 'available');
  assert.strictEqual(list[0].lat, 49.84);
  assert.ok(list[0].isAvailable());
});

test('PgVehicleModelRepository.findPopular: запит до vehicles, ліміт передається параметром', async () => {
  const db = fakeDb([{ id: 1, name: 'Rider X1', type: 'ebike', range_km: 70, max_speed_kmh: 25, power_watts: 250, price_per_day: '250.00' }]);
  const models = await new PgVehicleModelRepository({ database: db }).findPopular(3);
  assert.strictEqual(models[0].type, 'bike');
  assert.strictEqual(models[0].pricePerDay, 250);
  assert.deepStrictEqual(db.calls[0].params, [3]);
  assert.ok(!db.calls[0].text.includes('vehicle_models'), 'таблиці vehicle_models у БД немає');
});

test('GetCatalogItem: некоректний id → null без запиту до БД', async () => {
  let called = false;
  const uc = new GetCatalogItem({ catalogRepository: { findById: async () => { called = true; return {}; } } });
  assert.strictEqual(await uc.execute('abc'), null);
  assert.strictEqual(await uc.execute('-5'), null);
  assert.strictEqual(called, false);
  assert.ok(await uc.execute('3'));
  assert.strictEqual(called, true);
});

test('CatalogController.get: 404, якщо немає', async () => {
  const ctrl = new CatalogController({ listCatalog: {}, getCatalogItem: { execute: async () => null } });
  let status = null; let body = null;
  const res = { status(s) { status = s; return this; }, json(b) { body = b; return this; } };
  await ctrl.get({ params: { id: '99' } }, res, () => {});
  assert.strictEqual(status, 404);
  assert.ok(body.error);
});
