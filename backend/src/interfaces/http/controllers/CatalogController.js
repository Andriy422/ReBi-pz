// INTERFACES: публічний каталог, картка транспорту, довідники, розрахунок вартості.
const { parse, schemas } = require('../schemas');
const { catalogItemDto, vehicleCardDto } = require('../presenters');

class CatalogController {
  constructor({ searchCatalog, getVehicleCard, listStations, listAccessories, quoteBooking }) {
    Object.assign(this, { searchCatalog, getVehicleCard, listStations, listAccessories, quoteBooking });
  }

  search = async (req, res, next) => {
    try {
      const q = parse(schemas.catalogQuery, req.query);
      const result = await this.searchCatalog.execute({ ...q, rangeBucket: q.range });
      res.json({ ...result, items: result.items.map((i) => catalogItemDto(i, q.lang)) });
    } catch (err) {
      next(err);
    }
  };

  card = async (req, res, next) => {
    try {
      const { id } = parse(schemas.idParams, req.params);
      const { lang } = parse(schemas.langQuery, req.query);
      res.json(vehicleCardDto(await this.getVehicleCard.execute({ id }), lang));
    } catch (err) {
      next(err);
    }
  };

  stations = async (req, res, next) => {
    try {
      res.json(await this.listStations.execute(parse(schemas.stationsQuery, req.query)));
    } catch (err) {
      next(err);
    }
  };

  accessories = async (req, res, next) => {
    try {
      res.json(await this.listAccessories.execute());
    } catch (err) {
      next(err);
    }
  };

  quote = async (req, res, next) => {
    try {
      const { accessoryItems, ...quote } = await this.quoteBooking.execute({
        user: req.user || null,
        input: parse(schemas.quote, req.body),
      });
      res.json({ ...quote, accessories: accessoryItems });
    } catch (err) {
      next(err);
    }
  };
}
module.exports = { CatalogController };
