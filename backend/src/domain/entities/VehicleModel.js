// DOMAIN: модель транспорту (бренд + модель) з популярністю.
class VehicleModel {
  constructor({ brand, model, type, bookingsCount, imageUrl }) {
    Object.assign(this, { brand, model, type, bookingsCount, imageUrl });
  }
}
module.exports = { VehicleModel };
