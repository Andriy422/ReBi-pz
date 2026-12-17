const test = require('node:test');
const assert = require('node:assert/strict');
const { schemas } = require('../../src/interfaces/http/schemas');
const { toCatalogItem } = require('../../src/infrastructure/repositories/PgCatalogRepository');

test('A Lviv pin can stand alone, typed addresses need a street and house number', () => {
  const pin = { name: 'Львів', latitude: 49.84, longitude: 24.03 };
  assert.equal(schemas.station.parse(pin).address, '49.84000, 24.03000');
  assert.equal(schemas.station.safeParse({ ...pin, latitude: 50 }).success, false);
  for (const address of ['def', '123456', 'Кульпарківська']) {
    assert.equal(schemas.station.safeParse({ ...pin, address }).success, false);
    assert.equal(schemas.stationUpdate.safeParse({ address }).success, false);
  }
  assert.ok(schemas.station.safeParse({ ...pin, address: 'Кульпарківська 151' }).success);
});

test('Catalog preserves non-daily rates without inventing a daily price', () => {
  const dto = toCatalogItem({ id: 1, price_hour: '25', price_week: '500', price_month: '1800' });
  assert.deepEqual([dto.pricePerHour, dto.pricePerDay, dto.pricePerWeek, dto.pricePerMonth], [25, null, 500, 1800]);
});
