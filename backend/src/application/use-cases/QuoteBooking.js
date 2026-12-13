// APPLICATION: попередній розрахунок вартості (без створення броні, доступний гостям).
const { parsePeriod, assertVehicleBookable, resolveAccessories, computeQuote } = require('../bookingQuote');

class QuoteBooking {
  constructor({ bookingRepository, referenceRepository, config }) {
    Object.assign(this, { bookingRepository, referenceRepository, config });
  }

  async execute({ user, input }) {
    const vehicle = await this.bookingRepository.getBookableVehicle(input.vehicleId);
    assertVehicleBookable(vehicle, user && user.id);
    const period = parsePeriod(input, { maxRentalDays: this.config.maxRentalDays });

    const ids = (input.accessories || []).map((a) => a.accessoryId);
    const rows = await this.referenceRepository.findAccessoriesByIds(ids);
    const quote = computeQuote({ vehicle, input, period, accessoryList: resolveAccessories(input.accessories, rows) });
    const available = await this.bookingRepository.isVehicleFree(vehicle.id, period.start, period.end);
    return { ...quote, available };
  }
}
module.exports = { QuoteBooking };
