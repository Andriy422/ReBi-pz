// INFRASTRUCTURE: GET /api/models/popular?limit=N (популярні моделі на головній).
import { createVehicleModel } from '../../domain/entities/vehicleModel'
import { ensureArray, normalizeType, toNumber } from '../mappers/apiMappers'

export function makeHttpVehicleModelRepository({ http }) {
  return {
    async findPopular(limit = 3) {
      const data = ensureArray(await http.getJson(`/api/models/popular?limit=${limit}`))
      return data.map((dto) =>
        createVehicleModel({
          ...dto,
          id: toNumber(dto.id),
          type: normalizeType(dto.type),
          rangeKm: toNumber(dto.rangeKm),
          maxSpeedKmh: toNumber(dto.maxSpeedKmh),
          powerW: toNumber(dto.powerW),
          pricePerDay: toNumber(dto.pricePerDay),
        }),
      )
    },
  }
}
