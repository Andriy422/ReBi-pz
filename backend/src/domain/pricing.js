// DOMAIN: розрахунок вартості оренди. Чисті функції без доступу до БД.
// Усі суми рахуються в копійках (цілі числа), щоб уникнути похибок float.
const { badRequest } = require('./errors');

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
const MAX_HOURLY_HOURS = 24;
const LONG_TERM_MIN_DAYS = 30;

const toCents = (v) => (v === null || v === undefined ? null : Math.round(Number(v) * 100));
const fromCents = (c) => c / 100;

function durationDays(startAt, endAt) {
  return Math.max(1, Math.ceil((endAt - startAt) / DAY_MS));
}

// Мінімальна вартість покрити щонайменше N днів комбінацією доба/тиждень/місяць.
function minCostForDays(days, unitPrices) {
  const units = [
    { days: 1, price: unitPrices.day },
    { days: 7, price: unitPrices.week },
    { days: 30, price: unitPrices.month },
  ].filter((u) => u.price !== null && u.price !== undefined);
  if (units.length === 0) return null;

  const dp = new Array(days + 1).fill(Infinity);
  dp[0] = 0;
  for (let i = 1; i <= days; i += 1) {
    for (const u of units) {
      dp[i] = Math.min(dp[i], dp[Math.max(0, i - u.days)] + u.price);
    }
  }
  return dp[days];
}

/**
 * @param {{tariff: object, rentalType: 'hourly'|'daily'|'long_term', startAt: Date, endAt: Date}} p
 * tariff: { priceHour, priceDay, priceWeek, priceMonth } (числа або null)
 * @returns {{rentalAmount: number, days: number, hours: number}}
 */
function priceRental({ tariff, rentalType, startAt, endAt }) {
  const ms = endAt - startAt;
  if (!(ms > 0)) throw badRequest('Кінець оренди має бути пізніше за початок');

  const cents = {
    hour: toCents(tariff.priceHour),
    day: toCents(tariff.priceDay),
    week: toCents(tariff.priceWeek),
    month: toCents(tariff.priceMonth),
  };
  const hours = Math.max(1, Math.ceil(ms / HOUR_MS));
  const days = durationDays(startAt, endAt);

  if (rentalType === 'hourly') {
    if (cents.hour === null) throw badRequest('Для цього транспорту погодинна оренда недоступна');
    if (hours > MAX_HOURLY_HOURS) throw badRequest('Погодинна оренда діє до 24 годин, оберіть подобову');
    let amount = hours * cents.hour;
    if (cents.day !== null) amount = Math.min(amount, cents.day); // вигідніше за добу — беремо добу
    return { rentalAmount: fromCents(amount), days, hours };
  }

  if (rentalType === 'long_term' && days < LONG_TERM_MIN_DAYS) {
    throw badRequest(`Довгострокова оренда — від ${LONG_TERM_MIN_DAYS} днів`);
  }
  if (rentalType !== 'daily' && rentalType !== 'long_term') throw badRequest('Невідомий тип оренди');

  const amount = minCostForDays(days, { day: cents.day, week: cents.week, month: cents.month });
  if (amount === null) throw badRequest('Для цього транспорту не задано подобових тарифів');
  return { rentalAmount: fromCents(amount), days, hours };
}

/**
 * @param {{accessories: Array<{id:number, basePrice:number, priceType:'per_booking'|'per_day', quantity:number}>, days:number}} p
 */
function priceAccessories({ accessories, days }) {
  let total = 0;
  const items = accessories.map((a) => {
    const unit = toCents(a.basePrice);
    const line = unit * a.quantity * (a.priceType === 'per_day' ? days : 1);
    total += line;
    return { accessoryId: a.id, quantity: a.quantity, unitPrice: fromCents(unit), totalPrice: fromCents(line) };
  });
  return { items, accessoriesAmount: fromCents(total) };
}

module.exports = { priceRental, priceAccessories, durationDays, minCostForDays, HOUR_MS, DAY_MS };
