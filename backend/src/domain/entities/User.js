// DOMAIN: користувач платформи.
class User {
  constructor({ id, email, fullName, phone, role, preferredLang, googleSub, isBlacklisted, deletedAt }) {
    Object.assign(this, { id, email, fullName, phone, role, preferredLang, googleSub, isBlacklisted, deletedAt });
  }
}
module.exports = { User };
