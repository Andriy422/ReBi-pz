// INFRASTRUCTURE: GET /api/vehicles (вільний транспорт для карти).
import { createVehicle } from '../../domain/entities/vehicle'
import { ensureArray, normalizeStatus, normalizeType, toNumber } from '../mappers/apiMappers'

export function makeHttpVehicleRepository({ http }) {
  return {
    async findAvailable() {
      const data = ensureArray(await http.getJson('/api/vehicles'))
      return data.map((dto) =>
        createVehicle({
          ...dto,
          id: toNumber(dto.id),
          type: normalizeType(dto.type),
          status: normalizeStatus(dto.status),
        }),
      )
    },
  }
}
