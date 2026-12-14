class CatalogController {
  constructor({ listCatalog, getCatalogItem }) {
    this.listCatalog = listCatalog;
    this.getCatalogItem = getCatalogItem;
  }

  list = async (req, res, next) => {
    try {
      res.json(await this.listCatalog.execute());
    } catch (err) {
      next(err);
    }
  };

  get = async (req, res, next) => {
    try {
      const item = await this.getCatalogItem.execute(req.params.id);
      if (!item) return res.status(404).json({ error: 'Транспорт не знайдено' });
      return res.json(item);
    } catch (err) {
      return next(err);
    }
  };
}

module.exports = { CatalogController };
