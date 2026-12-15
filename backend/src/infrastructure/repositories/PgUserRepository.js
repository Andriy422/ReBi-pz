// INFRASTRUCTURE: реалізація порту UserRepository через Postgres.
const { UserRepository } = require('../../domain/repositories/UserRepository');
const { User } = require('../../domain/entities/User');
const { camelRows } = require('../db/sql');

const COLUMNS = 'id, email, full_name, phone, role, preferred_lang, email_notifications, avatar_url, google_sub, is_blacklisted, deleted_at';

const toUser = (r) =>
  r &&
  new User({
    id: r.id,
    email: r.email,
    fullName: r.full_name,
    phone: r.phone,
    avatarUrl: r.avatar_url,
    emailNotifications: r.email_notifications,
    role: r.role,
    preferredLang: r.preferred_lang,
    googleSub: r.google_sub,
    isBlacklisted: r.is_blacklisted,
    deletedAt: r.deleted_at,
  });

class PgUserRepository extends UserRepository {
  constructor({ database }) {
    super();
    this.database = database;
  }

  async findById(id) {
    const { rows } = await this.database.query(`SELECT ${COLUMNS} FROM users WHERE id = $1`, [id]);
    return toUser(rows[0]) || null;
  }

  async upsertFromGoogle({ sub, email, fullName, avatarUrl }) {
    // Не прив’язуємо наявний профіль за збігом email без підтвердження власника.
    const { rows } = await this.database.query(
      `INSERT INTO users (email, full_name, google_sub, avatar_url)
       VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING RETURNING ${COLUMNS}`,
      [email, fullName, sub, avatarUrl]
    );
    if (rows[0]) return toUser(rows[0]);
    const existing = await this.database.query(`UPDATE users SET avatar_url=$2 WHERE google_sub=$1 AND deleted_at IS NULL RETURNING ${COLUMNS}`, [sub, avatarUrl]);
    return toUser(existing.rows[0]) || null;
  }

  // Лише для локальної розробки (DEV_AUTH=true)
  async upsertDev({ email, fullName, role }) {
    const { rows } = await this.database.query(
      `INSERT INTO users (email, full_name, role)
       VALUES ($1, $2, $3)
       ON CONFLICT (email) DO UPDATE
         SET role = EXCLUDED.role, full_name = COALESCE(users.full_name, EXCLUDED.full_name)
       RETURNING ${COLUMNS}`,
      [email, fullName || null, role]
    );
    return toUser(rows[0]);
  }

  async updateProfile(id, { fullName, phone, preferredLang, emailNotifications }) {
    const { rows } = await this.database.query(
      `UPDATE users SET
         full_name      = COALESCE($2, full_name),
         phone          = CASE WHEN $6 THEN $3 ELSE phone END,
         preferred_lang = COALESCE($4, preferred_lang), email_notifications=COALESCE($5,email_notifications)
       WHERE id = $1 RETURNING ${COLUMNS}`,
      [id, fullName ?? null, phone ?? null, preferredLang ?? null, emailNotifications ?? null, phone !== undefined]
    );
    return toUser(rows[0]) || null;
  }

  async becomeLandlord(id) {
    const { rows } = await this.database.query(
      `UPDATE users SET role = 'landlord' WHERE id = $1 AND role = 'tenant' RETURNING ${COLUMNS}`,
      [id]
    );
    return toUser(rows[0]) || null;
  }

  async list({ search, role, blacklisted, limit, offset }) {
    const where = ['deleted_at IS NULL'];
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      where.push(`(email ILIKE $${params.length} OR full_name ILIKE $${params.length})`);
    }
    if (role) {
      params.push(role);
      where.push(`role = $${params.length}`);
    }
    if (blacklisted !== undefined) {
      params.push(blacklisted);
      where.push(`is_blacklisted = $${params.length}`);
    }
    params.push(limit, offset);
    const { rows } = await this.database.query(
      `SELECT id, email, full_name, phone, role, is_blacklisted,
              rating_as_tenant, reviews_count_as_tenant, rating_as_landlord, reviews_count_as_landlord,
              created_at, COUNT(*) OVER() AS total
         FROM users WHERE ${where.join(' AND ')}
        ORDER BY id DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );
    return { items: camelRows(rows).map(({ total, ...u }) => u), total: rows[0] ? rows[0].total : 0 };
  }

  // Запис у журналі; тригер у БД оновить users.is_blacklisted і перевірить, що дію виконує admin
  async addBlacklistLog({ userId, adminId, action, reason }) {
    await this.database.query(
      'INSERT INTO blacklist_logs (user_id, admin_id, action, reason) VALUES ($1, $2, $3, $4)',
      [userId, adminId, action, reason]
    );
  }
}

module.exports = { PgUserRepository };
