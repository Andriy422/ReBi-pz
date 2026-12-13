const test = require('node:test');
const assert = require('node:assert');
const { priceRental, priceAccessories, minCostForDays } = require('../../src/domain/pricing');

const H = 3_600_000;
const D = 24 * H;
const t0 = new Date('2030-01-01T10:00:00Z');
const tariff = { priceHour: 50, priceDay: 300, priceWeek: 1500, priceMonth: 5000 };
const rent = (rentalType, ms, tf = tariff) => priceRental({ tariff: tf, rentalType, startAt: t0, endAt: new Date(t0.getTime() + ms) });

test('подобова: комбінація доба/тиждень/місяць дає мінімальну ціну', () => {
  assert.strictEqual(rent('daily', 3 * D).rentalAmount, 900);
  assert.strictEqual(rent('daily', 6 * D).rentalAmount, 1500, '6 діб дешевше взяти тиждень');
  assert.strictEqual(rent('daily', 7 * D).rentalAmount, 1500);
  assert.strictEqual(rent('daily', 8 * D).rentalAmount, 1800);
  assert.strictEqual(rent('long_term', 30 * D).rentalAmount, 5000);
  assert.strictEqual(rent('long_term', 37 * D).rentalAmount, 6500);
});

test('неповна доба округлюється вгору', () => {
  assert.strictEqual(rent('daily', D + 1).rentalAmount, 600);
  assert.strictEqual(rent('daily', H).rentalAmount, 300);
});

test('погодинна: не дорожче за добу, максимум 24 години', () => {
  assert.strictEqual(rent('hourly', 3 * H).rentalAmount, 150);
  assert.strictEqual(rent('hourly', 3 * H + 1).rentalAmount, 200, 'початкова година рахується повністю');
  assert.strictEqual(rent('hourly', 10 * H).rentalAmount, 300);
  assert.throws(() => rent('hourly', 25 * H), { status: 400 });
});

test('відсутні тарифи та некоректні періоди', () => {
  assert.throws(() => rent('hourly', H, { priceDay: 300 }), /погодинна/);
  assert.throws(() => rent('daily', D, { priceHour: 50 }), /подобових/);
  assert.throws(() => rent('long_term', 10 * D), /30 днів/);
  assert.throws(() => priceRental({ tariff, rentalType: 'daily', startAt: t0, endAt: t0 }), { status: 400 });
  assert.strictEqual(rent('daily', 2 * D, { priceWeek: 700 }).rentalAmount, 700, 'лише тижневий тариф');
});

test('без похибок float', () => {
  assert.strictEqual(rent('daily', 3 * D, { priceDay: 33.33 }).rentalAmount, 99.99);
  assert.strictEqual(minCostForDays(3, { day: 10, week: null, month: null }), 30);
});

test('аксесуари: за бронювання та за добу', () => {
  const r = priceAccessories({
    days: 3,
    accessories: [
      { id: 1, basePrice: 50, priceType: 'per_booking', quantity: 2 },
      { id: 4, basePrice: 80, priceType: 'per_day', quantity: 1 },
    ],
  });
  assert.strictEqual(r.accessoriesAmount, 340);
  assert.deepStrictEqual(r.items.map((i) => i.totalPrice), [100, 240]);
});
