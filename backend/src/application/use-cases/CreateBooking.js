// APPLICATION: створення бронювання (статус pending, чекає підтвердження орендодавця).
const { badRequest, conflict, forbidden } = require('../../domain/errors');
const { parsePeriod, assertVehicleBookable, resolveAccessories, computeQuote } = require('../bookingQuote');

class CreateBooking {
  constructor({ bookingRepository, referenceRepository, notifier, config }) {
    Object.assign(this, { bookingRepository, referenceRepository, notifier, config });
  }

  async execute({ user, input }) {
    if (user.role === 'admin') throw forbidden('Адміністратор не може бронювати транспорт');

    const vehicle = await this.bookingRepository.getBookableVehicle(input.vehicleId);
    assertVehicleBookable(vehicle, user.id);

    if (!input.acceptsDriverRequirements) {
      const lic = vehicle.requiresLicense ? ' та мати посвідчення водія' : '';
      throw badRequest(`Підтвердіть, що вам не менше ${vehicle.minDriverAge} років${lic}`);
    }

    const period = parsePeriod(input, { maxRentalDays: this.config.maxRentalDays });

    // Місце отримання: де зараз стоїть транспорт; якщо не задано, обирає орендар
    let pickupStationId = vehicle.currentStationId;
    if (pickupStationId && input.pickupStationId && input.pickupStationId !== pickupStationId) {
      throw badRequest('Транспорт можна забрати лише зі станції, де він зараз знаходиться');
    }
    pickupStationId = pickupStationId || input.pickupStationId;
    if (!pickupStationId) throw badRequest('Вкажіть місце отримання');
    const returnStationId = input.returnStationId || pickupStationId;
    for (const sid of new Set([pickupStationId, returnStationId])) {
      if (!(await this.bookingRepository.stationUsableForVehicle(sid, vehicle.ownerId))) {
        throw badRequest(`Станція ${sid} недоступна`);
      }
    }

    const ids = (input.accessories || []).map((a) => a.accessoryId);
    const rows = await this.referenceRepository.findAccessoriesByIds(ids);
    const quote = computeQuote({ vehicle, input, period, accessoryList: resolveAccessories(input.accessories, rows) });

    if (!(await this.bookingRepository.isVehicleFree(vehicle.id, period.start, period.end))) {
      throw conflict('Транспорт уже заброньовано на цей період');
    }

    // Перетин періодів остаточно ловить exclusion-констрейнт у БД (23P01 → 409)
    const id = await this.bookingRepository.create({
      tenantId: user.id,
      landlordId: vehicle.ownerId,
      vehicleId: vehicle.id,
      pickupStationId,
      returnStationId,
      rentalType: input.rentalType,
      startAt: period.start,
      endAt: period.end,
      expiresAt: new Date(Date.now() + this.config.bookingConfirmTtlMin * 60_000),
      rentalAmount: quote.rentalAmount,
      accessoriesAmount: quote.accessoriesAmount,
      depositAmount: quote.depositAmount,
      currency: quote.currency,
      accessoryItems: quote.accessoryItems,
    });

    const booking = await this.bookingRepository.findById(id);
    this.notifier.bookingCreated(booking);
    return booking;
  }
}
module.exports = { CreateBooking };
