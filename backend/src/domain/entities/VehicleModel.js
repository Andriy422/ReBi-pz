// DOMAIN: модель транспорту (бренд + модель) з популярністю.
class VehicleModel {
  constructor({ id, name, brand, model, type, rangeKm, maxSpeedKmh, powerW, pricePerDay, isPopular, bookingsCount, imageUrl }) {
    if (pricePerDay < 0) throw new Error('Ціна не може бути від’ємною');
    Object.assign(this, { id, name, brand, model, type, rangeKm, maxSpeedKmh, powerW, pricePerDay, isPopular, bookingsCount, imageUrl });
  }
}
module.exports = { VehicleModel };
