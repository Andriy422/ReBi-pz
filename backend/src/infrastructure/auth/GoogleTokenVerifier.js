// INFRASTRUCTURE: перевірка Google ID-токена.
const { OAuth2Client } = require('google-auth-library');

class GoogleTokenVerifier {
  constructor({ clientId }) {
    this.clientId = clientId;
    this.client = clientId ? new OAuth2Client(clientId) : null;
  }

  get enabled() {
    return Boolean(this.client);
  }

  async verify(idToken) {
    const ticket = await this.client.verifyIdToken({ idToken, audience: this.clientId });
    const p = ticket.getPayload();
    if (!p.email || !p.email_verified) throw new Error('Email не підтверджено');
    return { sub: p.sub, email: p.email, fullName: p.name || null };
  }
}

module.exports = { GoogleTokenVerifier };
