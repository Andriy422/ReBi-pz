// INFRASTRUCTURE: каталог із бекенда: GET /api/catalog та GET /api/catalog/:id
// (контракт описано в docs/API-CONTRACT.md).
import { ensureArray, mapCatalogDto } from '../mappers/apiMappers'

export function makeHttpCatalogRepository({ http }) {
  return {
    async findAll() {
      const data = ensureArray(await http.getJson('/api/catalog'))
      return data.map(mapCatalogDto)
    },

    async findById(id) {
      try {
        return mapCatalogDto(await http.getJson(`/api/catalog/${encodeURIComponent(id)}`))
      } catch (error) {
        if (error.status === 404) return null // моделі з таким id немає
        throw error
      }
    },
  }
}
