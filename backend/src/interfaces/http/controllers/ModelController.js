// INTERFACES: популярні моделі.
const { parse, schemas } = require('../schemas');

class ModelController {
  constructor({ listPopularModels }) {
    this.listPopularModels = listPopularModels;
  }

  popular = async (req, res, next) => {
    try {
      const { limit } = parse(schemas.popularQuery, req.query);
      const models = await this.listPopularModels.execute({ limit });
      res.json(models.map((m) => ({ brand: m.brand, model: m.model, type: m.type, bookingsCount: m.bookingsCount, imageUrl: m.imageUrl })));
    } catch (err) {
      next(err);
    }
  };
}
module.exports = { ModelController };
