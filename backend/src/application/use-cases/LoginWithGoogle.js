// APPLICATION: вхід через Google ID-токен.
const { AppError } = require('../../domain/errors');

class LoginWithGoogle {
  constructor({ googleVerifier, userRepository, tokenService }) {
    this.googleVerifier = googleVerifier;
    this.userRepository = userRepository;
    this.tokenService = tokenService;
  }

  async execute({ idToken }) {
    if (this.googleVerifier.enabled === false) throw new AppError(503, 'Вхід через Google не налаштовано');
    if (typeof idToken !== 'string' || !idToken) throw new AppError(400, 'Потрібен idToken');

    let profile;
    try {
      profile = await this.googleVerifier.verify(idToken);
    } catch {
      throw new AppError(401, 'Недійсний токен Google');
    }

    const user = await this.userRepository.upsertFromGoogle(profile);
    if (user?.googleSub !== profile.sub) throw new AppError(409, 'Ця електронна адреса вже використовується іншим профілем');
    if (user.deletedAt || user.isBlacklisted) throw new AppError(403, 'Доступ заборонено');

    return { token: this.tokenService.sign(user), user };
  }
}
module.exports = { LoginWithGoogle };
