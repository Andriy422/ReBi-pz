// INTERFACES: кабінет орендодавця.
const { parse, schemas } = require('../schemas');
const { badRequest } = require('../../../domain/errors');

const run = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);

// Станції платформи мають owner_id IS NULL.
const stationOwner = user => user.role === 'admin' ? { id: null } : user;

class LandlordController {
  constructor(uc) {
    this.uc = uc;
  }

  listVehicles = run(async (req, res) => res.json(await this.uc.listMyVehicles.execute({ user: req.user })));

  getVehicle = run(async (req, res) => {
    const { id } = parse(schemas.idParams, req.params);
    res.json(await this.uc.getMyVehicle.execute({ user: req.user, id }));
  });

  createVehicle = run(async (req, res) => {
    const input = parse(schemas.vehicleCreate, req.body);
    res.status(201).json(await this.uc.createVehicle.execute({ user: req.user, input }));
  });

  updateVehicle = run(async (req, res) => {
    const { id } = parse(schemas.idParams, req.params);
    const input = parse(schemas.vehicleUpdate, req.body);
    if (Object.keys(input).length === 0) throw badRequest('Немає полів для оновлення');
    res.json(await this.uc.updateVehicle.execute({ user: req.user, id, input }));
  });

  setStatus = run(async (req, res) => {
    const { id } = parse(schemas.idParams, req.params);
    const { status } = parse(schemas.vehicleStatus, req.body);
    res.json(await this.uc.setVehicleStatus.execute({ user: req.user, id, status }));
  });

  updateTariffs = run(async (req, res) => {
    const { id } = parse(schemas.idParams, req.params);
    res.json(await this.uc.updateTariffs.execute({ user: req.user, id, tariffs: parse(schemas.tariffs, req.body) }));
  });

  addPhotos = run(async (req, res) => {
    const { id } = parse(schemas.idParams, req.params);
    res.status(201).json(await this.uc.addVehiclePhotos.execute({ user: req.user, id, files: req.files, frames: req.body.frames === "on" }));
  });

  removePhoto = run(async (req, res) => {
    const { id, photoId } = parse(schemas.vehiclePhotoParams, req.params);
    await this.uc.removeVehiclePhoto.execute({ user: req.user, id, photoId });
    res.status(204).end();
  });

  addDocument = run(async (req, res) => {
    const { id } = parse(schemas.idParams, req.params);
    const { docType } = parse(schemas.docType, req.body);
    res.status(201).json(await this.uc.addVehicleDocument.execute({ user: req.user, id, docType, file: req.file }));
  });

  listStations = run(async (req, res) => res.json(await this.uc.manageStations.list({ user: stationOwner(req.user) })));

  createStation = run(async (req, res) => res.status(201).json(await this.uc.manageStations.create({ user: stationOwner(req.user), input: parse(schemas.station, req.body) })));

  updateStation = run(async (req, res) => {
    const { id } = parse(schemas.idParams, req.params);
    const input = parse(schemas.stationUpdate, req.body);
    res.json(await this.uc.manageStations.update({ user: stationOwner(req.user), id, input }));
  });

  calendar = run(async (req, res) => {
    const q = parse(schemas.calendarQuery, req.query);
    res.json(await this.uc.getCalendar.execute({ user: req.user, ...q }));
  });

  analytics = run(async (req, res) => {
    const q = parse(schemas.analyticsQuery, req.query);
    const to = q.to ? new Date(q.to) : new Date();
    const from = q.from ? new Date(q.from) : new Date(to.getTime() - 30 * 86_400_000);
    res.json({ from, to, ...(await this.uc.getAnalytics.execute({ user: req.user, from, to })) });
  });
}
module.exports = { LandlordController };
