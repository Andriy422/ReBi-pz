// APPLICATION: сценарій «показати каталог транспорту».
class ListCatalog {
  constructor({ catalogRepository }) {
    this.catalogRepository = catalogRepository;
  }

  async execute() {
    return this.catalogRepository.findAll();
  }
}

module.exports = { ListCatalog };
