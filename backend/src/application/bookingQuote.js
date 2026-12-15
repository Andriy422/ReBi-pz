// APPLICATION: спільна логіка розрахунку для QuoteBooking і CreateBooking.
const { priceRental, priceAccessories, DAY_MS } = require('../domain/pricing');
const { badRequest, notFound, conflict, forbidden } = require('../domain/errors');

const START_TOLERANCE_MS = 5 * 60_000;

function parsePeriod({ startAt, endAt }, { maxRentalDays, now = new Date() }) {
  const start = new Date(startAt);
  const end = new Date(endAt);
  if (Number.isNaN(start) || Number.isNaN(end)) throw badRequest('Некоректні дата або час');
  if (start < new Date(now - START_TOLERANCE_MS)) throw badRequest('Початок оренди не може бути в минулому');
  if (end <= start) throw badRequest('Кінець оренди має бути пізніше за початок');
  if (end - start > maxRentalDays * DAY_MS) throw badRequest(`Максимальний строк оренди: ${maxRentalDays} днів`);
  if (start - now > 365 * DAY_MS) throw badRequest('Бронювати можна не далі ніж на рік наперед');
  return { start, end };
}

function assertVehicleBookable(vehicle, userId) {
  if (!vehicle || !['approved','published'].includes(vehicle.moderationStatus) || vehicle.isBlocked || vehicle.ownerDeleted || vehicle.ownerBlacklisted) {
    throw notFound('Транспорт не знайдено');
  }
  if (['maintenance', 'retired'].includes(vehicle.status)) throw conflict('Транспорт зараз недоступний для оренди');
  if (userId && vehicle.ownerId === userId) throw forbidden('Не можна орендувати власний транспорт');
}

// Зводить дублі аксесуарів і повертає позиції з цінами
function resolveAccessories(requested, rows) {
  const merged = new Map();
  for (const r of requested || []) merged.set(r.accessoryId, (merged.get(r.accessoryId) || 0) + r.quantity);
  const byId = new Map(rows.map((a) => [a.id, a]));
  const list = [];
  for (const [id, quantity] of merged) {
    const a = byId.get(id);
    if (!a) throw badRequest(`Аксесуар ${id} недоступний`);
    list.push({ id, basePrice: a.basePrice, priceType: a.priceType, quantity: Math.min(quantity, 5) });
  }
  return list;
}

function computeQuote({ vehicle, input, period, accessoryList }) {
  const rental = priceRental({
    tariff: vehicle,
    rentalType: input.rentalType,
    startAt: period.start,
    endAt: period.end,
  });
  const acc = priceAccessories({ accessories: accessoryList, days: rental.days });
  const total = Math.round((rental.rentalAmount + acc.accessoriesAmount) * 100) / 100;
  return {
    rentalAmount: rental.rentalAmount,
    accessoriesAmount: acc.accessoriesAmount,
    depositAmount: vehicle.depositAmount,
    totalAmount: total,
    payNow: Math.round((total + vehicle.depositAmount) * 100) / 100,
    currency: vehicle.currency,
    days: rental.days,
    hours: rental.hours,
    accessoryItems: acc.items,
  };
}

module.exports = { parsePeriod, assertVehicleBookable, resolveAccessories, computeQuote };
