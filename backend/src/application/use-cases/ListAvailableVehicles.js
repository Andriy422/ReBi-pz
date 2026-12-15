// APPLICATION: вільний транспорт для карти.
class ListAvailableVehicles {
  constructor({ vehicleRepository }) {
    this.vehicleRepository = vehicleRepository;
  }

  async execute() {
    const vehicles = await this.vehicleRepository.findAvailable();
    return vehicles.filter(vehicle => !vehicle.status || vehicle.status === 'available');
  }
}
module.exports = { ListAvailableVehicles };
