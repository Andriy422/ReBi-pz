// APPLICATION: публічний каталог і довідники.
const { notFound } = require('../../domain/errors');

class SearchCatalog {
  constructor({ catalogRepository }) {
    this.catalogRepository = catalogRepository;
  }

  async execute(filters) {
    const limit = filters.limit;
    const offset = (filters.page - 1) * limit;
    const { items, total } = await this.catalogRepository.search({ ...filters, limit, offset });
    return { items, total, page: filters.page, pages: Math.ceil(total / limit) };
  }
}

class GetVehicleCard {
  constructor({ catalogRepository }) {
    this.catalogRepository = catalogRepository;
  }

  async execute({ id }) {
    const card = await this.catalogRepository.getCard(id);
    if (!card) throw notFound('Транспорт не знайдено');
    return card;
  }
}

class ListStations {
  constructor({ referenceRepository }) {
    this.referenceRepository = referenceRepository;
  }

  execute(filters) {
    return this.referenceRepository.listStations(filters);
  }
}

class ListAccessories {
  constructor({ referenceRepository }) {
    this.referenceRepository = referenceRepository;
  }

  execute() {
    return this.referenceRepository.listAccessories();
  }
}

module.exports = { SearchCatalog, GetVehicleCard, ListStations, ListAccessories };
