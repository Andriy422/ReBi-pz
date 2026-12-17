// INFRASTRUCTURE: модерація каталогу та службові операції адміністратора.
const { camelRows, camelRow } = require('../db/sql');

class PgAdminRepository {
  constructor({ database }) {
    this.database = database;
  }

  async moderationQueue({ limit, offset }) {
    const { rows } = await this.database.query(
      `SELECT v.id, v.type, v.brand, v.model, v.year, v.title_ua, v.created_at,
              v.min_driver_age, v.requires_license, v.moderation_status,
              o.range_km, o.max_speed_kmh, o.max_payload_kg, o.power_watts,
              ARRAY(SELECT url FROM vehicle_photos WHERE vehicle_id=v.id ORDER BY sort_order,id) AS photos,
              u.id AS owner_id, u.full_name AS owner_name, u.email AS owner_email,
              (SELECT COUNT(*) FROM vehicle_documents d WHERE d.vehicle_id = v.id) AS documents_count,
              (SELECT COUNT(*) FROM vehicle_photos p WHERE p.vehicle_id = v.id) AS photos_count,
              COUNT(*) OVER() AS total
         FROM vehicles v
         JOIN vehicle_options o ON o.vehicle_id = v.id
         JOIN users u ON u.id = v.owner_id
        WHERE v.moderation_status = 'pending' AND v.status <> 'retired'
        ORDER BY v.created_at LIMIT $1 OFFSET $2`,
      [limit, offset]
    );
    return { items: camelRows(rows).map(({ total, ...i }) => i), total: rows[0] ? rows[0].total : 0 };
  }

  async getVehicleForModeration(id) {
    const { rows } = await this.database.query(
      `SELECT v.id, v.moderation_status, v.is_blocked,
              (SELECT COUNT(*) FROM vehicle_documents d WHERE d.vehicle_id = v.id) AS documents_count,
              (SELECT COUNT(*) FROM vehicle_photos p WHERE p.vehicle_id = v.id) AS photos_count
         FROM vehicles v WHERE v.id = $1`,
      [id]
    );
    return rows[0] ? camelRow(rows[0]) : null;
  }

  async approve(id, adminId) {
    const { rows } = await this.database.query(
      `UPDATE vehicles SET moderation_status = 'approved', moderated_by = $2, moderated_at = now(), moderation_comment = NULL
        WHERE id = $1 AND moderation_status IN ('pending', 'rejected') RETURNING id`,
      [id, adminId]
    );
    return rows.length > 0;
  }

  async reject(id, adminId, comment) {
    const { rows } = await this.database.query(
      `UPDATE vehicles SET moderation_status = 'rejected', moderated_by = $2, moderated_at = now(), moderation_comment = $3
        WHERE id = $1 AND moderation_status IN ('pending', 'approved') RETURNING id`,
      [id, adminId, comment]
    );
    return rows.length > 0;
  }

  async block(id, adminId, reason) {
    const { rows } = await this.database.query(
      `UPDATE vehicles SET is_blocked = TRUE, blocked_reason = $3, blocked_by = $2, blocked_at = now()
        WHERE id = $1 RETURNING id`,
      [id, adminId, reason]
    );
    return rows.length > 0;
  }

  async unblock(id) {
    const { rows } = await this.database.query(
      `UPDATE vehicles SET is_blocked = FALSE, blocked_reason = NULL, blocked_by = NULL, blocked_at = NULL
        WHERE id = $1 RETURNING id`,
      [id]
    );
    return rows.length > 0;
  }

  async listDocuments(vehicleId) {
    const { rows } = await this.database.query(
      'SELECT id, doc_type, original_name, mime_type, uploaded_at FROM vehicle_documents WHERE vehicle_id = $1 ORDER BY id',
      [vehicleId]
    );
    return camelRows(rows);
  }

  async getDocument(id) {
    const { rows } = await this.database.query(
      'SELECT id, vehicle_id, doc_type, storage_key, original_name, mime_type FROM vehicle_documents WHERE id = $1',
      [id]
    );
    return rows[0] ? camelRow(rows[0]) : null;
  }
}

module.exports = { PgAdminRepository };
