// INTERFACES: вхід, профіль, роль орендодавця.
const { parse, schemas } = require('../schemas');
const { userDto } = require('../presenters');

class AuthController {
  constructor({ loginWithGoogle, devLogin, updateProfile, becomeLandlord }) {
    Object.assign(this, { loginWithGoogle, devLogin, updateProfile, becomeLandlord });
  }

  google = async (req, res, next) => {
    try {
      const { idToken } = parse(schemas.googleLogin, req.body);
      const { token, user } = await this.loginWithGoogle.execute({ idToken });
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
