// APPLICATION: сценарій «картка одного транспорту».
class GetCatalogItem {
  constructor({ catalogRepository }) {
    this.catalogRepository = catalogRepository;
  }

  // повертає null, якщо id некоректний або транспорту немає
  async execute(id) {
    const n = Number(id);
    if (!Number.isInteger(n) || n <= 0) return null;
    return this.catalogRepository.findById(n);
  }
}

module.exports = { GetCatalogItem };
