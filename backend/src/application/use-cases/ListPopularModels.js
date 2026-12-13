// APPLICATION: популярні моделі.
class ListPopularModels {
  constructor({ vehicleModelRepository }) {
    this.vehicleModelRepository = vehicleModelRepository;
  }

  async execute({ limit = 6 } = {}) {
    const safeLimit = Math.min(Math.max(Number(limit) || 6, 1), 50);
    return this.vehicleModelRepository.findPopular(safeLimit);
  }
}
module.exports = { ListPopularModels };
