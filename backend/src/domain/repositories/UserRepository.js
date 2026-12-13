// DOMAIN: порт сховища користувачів.
class UserRepository {
  async findById(id) { throw new Error('Not implemented'); }
  async upsertFromGoogle(profile) { throw new Error('Not implemented'); }
}
module.exports = { UserRepository };
