// APPLICATION: вільний транспорт для карти.
class ListAvailableVehicles {
  constructor({ vehicleRepository }) {
    this.vehicleRepository = vehicleRepository;
  }

  async execute() {
    return this.vehicleRepository.findAvailable();
  }
}
module.exports = { ListAvailableVehicles };
