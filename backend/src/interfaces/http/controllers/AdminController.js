// INTERFACES: панель адміністратора.
const { parse, schemas } = require('../schemas');

const run = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);

class AdminController {
  constructor({ moderation, userAdmin, accessoryAdmin }) {
    Object.assign(this, { moderation, userAdmin, accessoryAdmin });
  }

  queue = run(async (req, res) => res.json(await this.moderation.queue(parse(schemas.moderationQueueQuery, req.query))));

  approve = run(async (req, res) => {
    const { id } = parse(schemas.idParams, req.params);
    res.json(await this.moderation.approve({ admin: req.user, id }));
  });

  reject = run(async (req, res) => {
    const { id } = parse(schemas.idParams, req.params);
    const { comment } = parse(schemas.rejectVehicle, req.body);
    res.json(await this.moderation.reject({ admin: req.user, id, comment }));
  });

  block = run(async (req, res) => {
    const { id } = parse(schemas.idParams, req.params);
    const { reason } = parse(schemas.reason, req.body);
    res.json(await this.moderation.block({ admin: req.user, id, reason }));
  });

  unblock = run(async (req, res) => {
    const { id } = parse(schemas.idParams, req.params);
    res.json(await this.moderation.unblock({ id }));
  });

  users = run(async (req, res) => res.json(await this.userAdmin.list(parse(schemas.usersQuery, req.query))));

  blacklist = run(async (req, res) => {
    const { id } = parse(schemas.idParams, req.params);
    const { blocked, reason } = parse(schemas.blacklist, req.body);
    res.json(await this.userAdmin.setBlacklist({ admin: req.user, userId: id, blocked, reason }));
  });

  accessories = run(async (req, res) => res.json(await this.accessoryAdmin.list()));

  createAccessory = run(async (req, res) => res.status(201).json(await this.accessoryAdmin.create(parse(schemas.accessoryCreate, req.body))));

  updateAccessory = run(async (req, res) => {
    const { id } = parse(schemas.idParams, req.params);
    res.json(await this.accessoryAdmin.update(id, parse(schemas.accessoryUpdate, req.body)));
  });
}
module.exports = { AdminController };
