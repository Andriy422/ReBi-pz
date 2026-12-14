// INFRASTRUCTURE: «Популярні моделі» з каталогу (топ за популярністю) — запасний варіант,
// коли /api/models/popular недоступний.
import { createVehicleModel } from '../../domain/entities/vehicleModel'

export function makePopularFromCatalogRepository({ catalogRepository }) {
  return {
    async findPopular(limit = 3) {
      const all = await catalogRepository.findAll()
      return [...all]
        .sort((a, b) => b.popularity - a.popularity)
        .slice(0, limit)
        .map((m) =>
          createVehicleModel({
            id: m.id,
            name: m.name,
            type: m.type,
            rangeKm: m.rangeKm,
            maxSpeedKmh: m.maxSpeedKmh,
            powerW: m.powerW,
            pricePerDay: m.pricePerDay,
            isPopular: true,
          }),
        )
    },
  }
}
