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
    if (typeof p?.sub !== 'string' || !p.sub || p.sub.length > 100) throw new Error('Некоректний Google ID');
    if (typeof p.email !== 'string' || !p.email || p.email_verified !== true) throw new Error('Email не підтверджено');
    const avatarUrl = typeof p.picture === 'string' && /^https:\/\/[a-z0-9-]+\.googleusercontent\.com\//i.test(p.picture) ? p.picture : null;
    return { avatarUrl, sub: p.sub, email: p.email, fullName: typeof p.name === 'string' ? p.name.trim().slice(0, 150) || null : null };
  }
}

module.exports = { GoogleTokenVerifier };
