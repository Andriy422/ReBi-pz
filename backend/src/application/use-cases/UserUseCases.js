// APPLICATION: профіль користувача, роль орендодавця, dev-вхід.
const { AppError, forbidden, conflict } = require('../../domain/errors');

class DevLogin {
  constructor({ userRepository, tokenService, enabled }) {
    Object.assign(this, { userRepository, tokenService, enabled });
  }

  async execute({ email, fullName, role }) {
    if (!this.enabled) throw new AppError(404, 'Не знайдено');
    const user = await this.userRepository.upsertDev({ email, fullName, role });
    if (user.isBlacklisted) throw forbidden('Доступ заборонено');
    return { token: this.tokenService.sign(user), user };
  }
}

class UpdateProfile {
  constructor({ userRepository }) {
    this.userRepository = userRepository;
  }

  execute({ user, data }) {
    return this.userRepository.updateProfile(user.id, data);
  }
}

class BecomeLandlord {
  constructor({ userRepository }) {
    this.userRepository = userRepository;
  }

  async execute({ user }) {
    if (user.role === 'landlord') return user;
    if (user.role !== 'tenant') throw forbidden('Цей акаунт не може стати орендодавцем');
    const updated = await this.userRepository.becomeLandlord(user.id);
    if (!updated) throw conflict('Не вдалося змінити роль');
    return updated;
  }
}

module.exports = { DevLogin, UpdateProfile, BecomeLandlord };
