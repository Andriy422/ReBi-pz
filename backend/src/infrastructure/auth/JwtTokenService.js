// INFRASTRUCTURE: підпис і перевірка JWT. У токені лише id користувача;
// роль і чорний список щоразу беруться з БД, тому зміни діють одразу.
const jwt = require('jsonwebtoken');

class JwtTokenService {
  constructor({ secret, expiresIn = '12h' }) {
    this.secret = secret;
    this.expiresIn = expiresIn;
  }

  sign(user) {
    return jwt.sign({}, this.secret, { subject: String(user.id), expiresIn: this.expiresIn, algorithm: 'HS256' });
  }

  verify(token) {
    const payload = jwt.verify(token, this.secret, { algorithms: ['HS256'] });
    return { id: Number(payload.sub) };
  }
}

module.exports = { JwtTokenService };
