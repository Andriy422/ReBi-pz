// DOMAIN: порт сховища транспорту.
class VehicleRepository {
  /** @returns {Promise<import('../entities/Vehicle').Vehicle[]>} */
  async findAvailable() {
    throw new Error('Not implemented');
  }
}
module.exports = { VehicleRepository };
