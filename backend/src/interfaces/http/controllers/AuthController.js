// INTERFACES: вхід, профіль, роль орендодавця.
const { parse, schemas } = require('../schemas');
const { userDto } = require('../presenters');

class AuthController {
  constructor({ clientId, secure, loginWithGoogle, devLogin, updateProfile, becomeLandlord }) {
    this.clientId = clientId;
    this.cookie = { httpOnly: true, sameSite: 'lax', secure, path: '/api' };
    Object.assign(this, { loginWithGoogle, devLogin, updateProfile, becomeLandlord });
  }

  config = (req, res) => res.json({ googleClientId: this.clientId || null });

  logout = (req, res) => res.clearCookie('rebi_session', this.cookie).sendStatus(204);

  google = async (req, res, next) => {
    try {
      const { idToken } = parse(schemas.googleLogin, req.body);
      const { token, user } = await this.loginWithGoogle.execute({ idToken });
      if (req.body.session === 'cookie') {
        return res.cookie('rebi_session', token, this.cookie).json({ user: userDto(user) });
      }
      res.json({ token, user: userDto(user) });
    } catch (err) {
      next(err);
    }
  };

  dev = async (req, res, next) => {
    try {
      const { token, user } = await this.devLogin.execute(parse(schemas.devLogin, req.body));
      res.json({ token, user: userDto(user) });
    } catch (err) {
      next(err);
    }
  };

  me = (req, res) => res.json(userDto(req.user));

  update = async (req, res, next) => {
    try {
      const data = parse(schemas.updateProfile, req.body);
      res.json(userDto(await this.updateProfile.execute({ user: req.user, data })));
    } catch (err) {
      next(err);
    }
  };

  landlord = async (req, res, next) => {
    try {
      res.json(userDto(await this.becomeLandlord.execute({ user: req.user })));
    } catch (err) {
      next(err);
    }
  };
}
module.exports = { AuthController };
