// APPLICATION: адміністратор: модерація, блокування, чорний список, довідники.
const { badRequest, notFound, conflict, forbidden } = require('../../domain/errors');

class ModerationUseCases {
  constructor({ adminRepository }) {
    this.adminRepository = adminRepository;
  }

  async queue({ page, limit }) {
    const { items, total } = await this.adminRepository.moderationQueue({ limit, offset: (page - 1) * limit });
    return { items, total, page, pages: Math.ceil(total / limit) };
  }

  async approve({ admin, id }) {
    const v = await this.adminRepository.getVehicleForModeration(id);
    if (!v) throw notFound('Транспорт не знайдено');
    if (v.documentsCount === 0) throw conflict('Не можна схвалити без документів (техпаспорт або чек)');
    if (v.photosCount === 0) throw conflict('Не можна схвалити без фото');
    if (!(await this.adminRepository.approve(id, admin.id))) throw conflict('Оголошення вже схвалене');
    return { id, moderationStatus: 'approved' };
  }

  async reject({ admin, id, comment }) {
    if (!(await this.adminRepository.getVehicleForModeration(id))) throw notFound('Транспорт не знайдено');
    if (!(await this.adminRepository.reject(id, admin.id, comment))) throw conflict('Оголошення вже відхилене');
    return { id, moderationStatus: 'rejected' };
  }

  async block({ admin, id, reason }) {
    if (!(await this.adminRepository.block(id, admin.id, reason))) throw notFound('Транспорт не знайдено');
    return { id, isBlocked: true };
  }

  async unblock({ id }) {
    if (!(await this.adminRepository.unblock(id))) throw notFound('Транспорт не знайдено');
    return { id, isBlocked: false };
  }

  listDocuments({ vehicleId }) {
    return this.adminRepository.listDocuments(vehicleId);
  }

  async getDocument({ id }) {
    const doc = await this.adminRepository.getDocument(id);
    if (!doc) throw notFound('Документ не знайдено');
    return doc;
  }
}

class UserAdminUseCases {
  constructor({ userRepository }) {
    this.userRepository = userRepository;
  }

  async list({ search, role, blacklisted, page, limit }) {
    const { items, total } = await this.userRepository.list({ search, role, blacklisted, limit, offset: (page - 1) * limit });
    return { items, total, page, pages: Math.ceil(total / limit) };
  }

  async setBlacklist({ admin, userId, blocked, reason }) {
    if (userId === admin.id) throw badRequest('Не можна змінювати власний статус');
    const target = await this.userRepository.findById(userId);
    if (!target) throw notFound('Користувача не знайдено');
    if (target.role === 'admin') throw forbidden('Не можна блокувати адміністратора');
    if (target.isBlacklisted === blocked) throw conflict(blocked ? 'Користувач уже в чорному списку' : 'Користувача немає в чорному списку');
    await this.userRepository.addBlacklistLog({ userId, adminId: admin.id, action: blocked ? 'blocked' : 'unblocked', reason });
    return { id: userId, isBlacklisted: blocked };
  }
}

class AccessoryAdminUseCases {
  constructor({ referenceRepository }) {
    this.referenceRepository = referenceRepository;
  }

  list() {
    return this.referenceRepository.listAccessories({ includeInactive: true });
  }

  create(input) {
    return this.referenceRepository.createAccessory(input);
  }

  async update(id, input) {
    const a = await this.referenceRepository.updateAccessory(id, input);
    if (!a) throw notFound('Аксесуар не знайдено');
    return a;
  }
}

module.exports = { ModerationUseCases, UserAdminUseCases, AccessoryAdminUseCases };
