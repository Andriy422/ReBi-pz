// INTERFACES: прийом телеметрії від пристроїв.
const { parse, schemas } = require('../schemas');

class IotController {
  constructor({ reportTelemetry }) {
    this.reportTelemetry = reportTelemetry;
  }

  telemetry = async (req, res, next) => {
    try {
      await this.reportTelemetry.execute(parse(schemas.telemetry, req.body));
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  };
}
module.exports = { IotController };
