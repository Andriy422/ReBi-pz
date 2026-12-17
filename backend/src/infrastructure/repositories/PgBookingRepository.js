// INFRASTRUCTURE: бронювання, застава, відгуки.
// Перетин періодів гарантує exclusion-констрейнт у БД, переходи статусів: умовні UPDATE ... WHERE status = ...
const { camelRows, camelRow } = require('../db/sql');

const { notFound } = require('../../domain/errors');
const OPEN_CHAT = "b.status='active' OR (b.status='pending' AND b.expires_at>now())";

class PgBookingRepository {
  constructor({ database }) {
    this.database = database;
  }

  async getBookableVehicle(vehicleId) {
    const { rows } = await this.database.query(
      `SELECT v.id, v.owner_id, v.type, v.brand, v.model, v.status, v.moderation_status, v.is_blocked,
              v.current_station_id, v.min_driver_age, v.requires_license,
              t.price_hour, t.price_day, t.price_week, t.price_month, t.deposit_amount, t.currency,
              u.is_blacklisted AS owner_blacklisted, (u.deleted_at IS NOT NULL) AS owner_deleted
         FROM vehicles v
         JOIN vehicle_tariffs t ON t.vehicle_id = v.id
         JOIN users u ON u.id = v.owner_id
        WHERE v.id = $1`,
      [vehicleId]
    );
    return rows[0] ? camelRow(rows[0]) : null;
  }

  async isVehicleFree(vehicleId, startAt, endAt, excludeBookingId = null) {
    const { rows } = await this.database.query(
      `SELECT 1 FROM bookings
        WHERE vehicle_id = $1 AND status IN ('pending', 'active')
          AND tstzrange(start_at, end_at) && tstzrange($2::timestamptz, $3::timestamptz)
          AND ($4::bigint IS NULL OR id <> $4)
        LIMIT 1`,
      [vehicleId, startAt, endAt, excludeBookingId]
    );
    return rows.length === 0;
  }

  async stationUsableForVehicle(stationId, ownerId) {
    const { rows } = await this.database.query(
      'SELECT 1 FROM rental_stations WHERE id = $1 AND is_active AND (owner_id IS NULL OR owner_id = $2)',
      [stationId, ownerId]
    );
    return rows.length > 0;
  }

  async create(b) {
    return this.database.transaction(
      async (c) => {
        const { rows } = await c.query(
          `INSERT INTO bookings (tenant_id, landlord_id, vehicle_id, pickup_station_id, return_station_id, rental_type,
                                 status, start_at, end_at, expires_at, rental_amount, accessories_amount, deposit_amount, currency)
           VALUES ($1,$2,$3,$4,$5,$6,'pending',$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
          [
            b.tenantId, b.landlordId, b.vehicleId, b.pickupStationId, b.returnStationId, b.rentalType,
            b.startAt, b.endAt, b.expiresAt, b.rentalAmount, b.accessoriesAmount, b.depositAmount, b.currency,
          ]
        );
        const id = rows[0].id;
        for (const it of b.accessoryItems) {
          await c.query(
            'INSERT INTO booking_accessories (booking_id, accessory_id, quantity, unit_price, total_price) VALUES ($1,$2,$3,$4,$5)',
            [id, it.accessoryId, it.quantity, it.unitPrice, it.totalPrice]
          );
        }
        return id;
      },
      { actorId: b.tenantId }
    );
  }

  async findById(id) {
    const main = await this.database.query(
      `SELECT b.*,
              v.brand, v.model, v.type AS vehicle_type, v.title_ua, v.title_en,
              tu.full_name AS tenant_name, CASE WHEN tu.email_notifications THEN tu.email END AS tenant_email, tu.phone AS tenant_phone, tu.preferred_lang AS tenant_lang,
              lu.full_name AS landlord_name, CASE WHEN lu.email_notifications THEN lu.email END AS landlord_email, lu.phone AS landlord_phone, lu.preferred_lang AS landlord_lang,
              ps.name AS pickup_name, ps.address AS pickup_address, ps.latitude AS pickup_lat, ps.longitude AS pickup_lng,
              rs.name AS return_name, rs.address AS return_address, rs.latitude AS return_lat, rs.longitude AS return_lng
         FROM bookings b
         JOIN vehicles v ON v.id = b.vehicle_id
         JOIN users tu ON tu.id = b.tenant_id
         JOIN users lu ON lu.id = b.landlord_id
         JOIN rental_stations ps ON ps.id = b.pickup_station_id
         JOIN rental_stations rs ON rs.id = b.return_station_id
        WHERE b.id = $1`,
      [id]
    );
    if (!main.rows[0]) return null;
    const [acc, dep] = await Promise.all([
      this.database.query(
        `SELECT ba.accessory_id, a.code, a.name_ua, a.name_en, a.price_type, ba.quantity, ba.unit_price, ba.total_price
           FROM booking_accessories ba JOIN accessories a ON a.id = ba.accessory_id WHERE ba.booking_id = $1 ORDER BY ba.id`,
        [id]
      ),
      this.database.query(
        `SELECT id, amount, captured_amount, currency, status, method, held_at, released_at, captured_at, capture_reason
           FROM deposits WHERE booking_id = $1 ORDER BY attempt DESC LIMIT 1`,
        [id]
      ),
    ]);
    return {
      ...camelRow(main.rows[0]),
      accessories: camelRows(acc.rows),
      deposit: dep.rows[0] ? camelRow(dep.rows[0]) : null,

    };
  }

  async unread(userId) {
    const { rows } = await this.database.query(`
      SELECT count(*)::int AS count FROM booking_messages m JOIN bookings b ON b.id=m.booking_id
      WHERE $1 IN (b.tenant_id,b.landlord_id) AND m.sender_id<>$1 AND m.read_at IS NULL`, [userId]);
    return rows[0];
  }

  async chats(userId) {
    const { rows } = await this.database.query(`
      SELECT b.id, u.full_name AS name, COALESCE(v.title_ua,v.brand || ' ' || v.model) AS vehicle,
        latest.body, latest.sender_id=$1 AS mine, COALESCE(latest.sent_at,b.created_at) AS "updatedAt",
        (SELECT count(*)::int FROM booking_messages m WHERE m.booking_id=b.id
          AND m.sender_id<>$1 AND m.read_at IS NULL) AS unread
      FROM bookings b JOIN vehicles v ON v.id=b.vehicle_id
      JOIN users u ON u.id=CASE WHEN b.tenant_id=$1 THEN b.landlord_id ELSE b.tenant_id END
      LEFT JOIN LATERAL (SELECT body,sent_at,sender_id FROM booking_messages
        WHERE booking_id=b.id ORDER BY id DESC LIMIT 1) latest ON true
      WHERE $1 IN (b.tenant_id,b.landlord_id) AND (latest.body IS NOT NULL OR ${OPEN_CHAT})
      ORDER BY "updatedAt" DESC,b.id DESC`, [userId]);
    return rows;
  }

  async thread(id, userId, before) {
    const { rows } = await this.database.query(`
      SELECT (${OPEN_CHAT}) AS "canSend" FROM bookings b
      WHERE b.id=$1 AND $2 IN (b.tenant_id,b.landlord_id)`, [id, userId]);
    if (!rows.length) throw notFound('Листування недоступне');
    const messages = await this.messages(id, userId, before);
    return { ...rows[0], messages };
  }

  async markRead(id, userId, ids) {
    const { rowCount } = await this.database.query(`
      UPDATE booking_messages m SET read_at=now() FROM bookings b
      WHERE b.id=$1 AND m.booking_id=b.id AND $2 IN (b.tenant_id,b.landlord_id)
        AND m.sender_id<>$2 AND m.read_at IS NULL AND m.id=ANY($3::bigint[])`, [id, userId, ids]);
    return { updated: rowCount };
  }

  async sendMessage(id, userId, { body, clientId }) {
    const { rows } = await this.database.query(`
      INSERT INTO booking_messages (booking_id,sender_id,body,client_id)
      SELECT b.id,$2,$3,$4 FROM bookings b WHERE b.id=$1 AND $2 IN (b.tenant_id,b.landlord_id)
        AND (${OPEN_CHAT}) FOR SHARE
      ON CONFLICT (booking_id,sender_id,client_id) DO UPDATE SET client_id=EXCLUDED.client_id
      RETURNING id,body,sent_at AS "sentAt",true AS mine`, [id, userId, body, clientId]);
    if (!rows.length) throw notFound('Листування недоступне');
    return rows[0];
  }

  async messages(id, viewerId, before) {
    const {rows}=await this.database.query(`
      SELECT m.id,m.sender_id=$2 AS mine,m.body,m.read_at IS NOT NULL AS read,m.sent_at AS "sentAt"
      FROM booking_messages m JOIN bookings b ON m.booking_id=b.id
      WHERE b.id=$1 AND $2 IN (b.tenant_id,b.landlord_id) AND ($3::bigint IS NULL OR m.id<$3) ORDER BY m.id DESC LIMIT 100`,[id,viewerId,before]);
    return rows.reverse();
  }

  async listForUser(userId, side, { status, group, limit, offset }) {
    const col = side === 'landlord' ? 'b.landlord_id' : 'b.tenant_id';
    const counterpart = side === 'landlord' ? 'b.tenant_id' : 'b.landlord_id';
    const params = [userId];
    let statusFilter = '';
    if (group === 'history') statusFilter = "AND b.status IN ('cancelled','completed')";
    if (group === 'open') statusFilter = "AND b.status IN ('pending','active')";
    if (status) {
      params.push(status);
      statusFilter = `AND b.status = $${params.length}`;
    }
    params.push(limit, offset);
    const { rows } = await this.database.query(
      `SELECT b.id, b.status, b.rental_type, b.start_at, b.end_at, b.handed_over_at, b.returned_at, b.expires_at,
              b.rental_amount, b.accessories_amount, b.total_amount, b.deposit_amount, b.currency, b.created_at,
              v.id AS vehicle_id, v.brand, v.model, v.title_ua, v.title_en,
              (SELECT url FROM vehicle_photos p WHERE p.vehicle_id = v.id ORDER BY p.is_cover DESC, p.sort_order, p.id LIMIT 1) AS cover_url,
              cu.id AS counterpart_id, cu.full_name AS counterpart_name,
              (SELECT body FROM booking_messages WHERE booking_id=b.id ORDER BY id DESC LIMIT 1) AS last_message,
              COUNT(*) OVER() AS total
         FROM bookings b
         JOIN vehicles v ON v.id = b.vehicle_id
         JOIN users cu ON cu.id = ${counterpart}
        WHERE ${col} = $1 ${statusFilter}
        ORDER BY b.created_at DESC
        LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );
    return { items: camelRows(rows).map(({ total, ...i }) => i), total: rows[0] ? rows[0].total : 0 };
  }

  async confirm(id, actorId) {
    return this.database.transaction(
      async (c) => {
        const { rows } = await c.query(
          `UPDATE bookings SET status = 'active' WHERE id = $1 AND landlord_id=$2 AND status = 'pending' AND expires_at > now() AND end_at>now() RETURNING id`,
          [id,actorId]
        );
        return rows.length > 0;
      },
      { actorId }
    );
  }

  async cancel(id, actorId, reason) {
    return this.database.transaction(
      async (c) => {
        const { rows } = await c.query(
          `UPDATE bookings SET status = 'cancelled', cancelled_by = $2, cancel_reason = $3, cancelled_at = now()
            WHERE id = $1 AND status IN ('pending', 'active') AND handed_over_at IS NULL RETURNING id`,
          [id, actorId, reason]
        );
        if (rows.length === 0) return false;
        await c.query(
          `UPDATE deposits
              SET released_at = CASE WHEN status = 'held' THEN now() ELSE released_at END,
                  status = CASE WHEN status = 'held' THEN 'released'::deposit_status ELSE 'expired'::deposit_status END
            WHERE booking_id = $1 AND status IN ('pending', 'processing', 'held')`,
          [id]
        );
        return true;
      },
      { actorId }
    );
  }

  async handover(id, actorId) {
    const {rowCount} = await this.database.query(
      `UPDATE bookings b SET handed_over_at=now()
         FROM vehicles v WHERE b.id=$1 AND b.landlord_id=$2 AND b.vehicle_id=v.id AND v.owner_id=$2
           AND NOT v.is_blocked AND v.status NOT IN ('retired','maintenance')
           AND b.status='active' AND b.handed_over_at IS NULL AND b.start_at<=now() AND b.end_at>now()
           AND NOT EXISTS (SELECT 1 FROM users u WHERE u.id=b.tenant_id AND (u.is_blacklisted OR u.deleted_at IS NOT NULL))
         RETURNING b.id`,[id,actorId]);
    return rowCount===1;
  }

  async complete(id, actorId) {
    return this.database.transaction(
      async (c) => {
        const { rows } = await c.query(
          `UPDATE bookings SET status = 'completed', returned_at = now()
            WHERE id = $1 AND landlord_id=$2 AND status = 'active' AND handed_over_at IS NOT NULL RETURNING id`,
          [id,actorId]
        );
        return rows.length > 0;
      },
      { actorId }
    );
  }

  async extend(id, actorId, { endAt, rentalAmount, accessoriesAmount, accessoryItems }) {
    return this.database.transaction(
      async (c) => {
        const { rows } = await c.query(
          `UPDATE bookings SET end_at = $2, rental_amount = $3, accessories_amount = $4
            WHERE id = $1 AND status = 'active' AND end_at < $2 AND end_at > now() RETURNING id`,
          [id, endAt, rentalAmount, accessoriesAmount]
        );
        if (rows.length === 0) return false;
        for (const it of accessoryItems) {
          await c.query('UPDATE booking_accessories SET total_price = $3 WHERE booking_id = $1 AND accessory_id = $2', [
            id, it.accessoryId, it.totalPrice,
          ]);
        }
        return true;
      },
      { actorId }
    );
  }

  // Фонове завдання: скасовує pending-броні, яких не підтвердили вчасно
  async expirePending() {
    return this.database.transaction(async (c) => {
      const { rows } = await c.query(
        `UPDATE bookings SET status = 'cancelled', cancelled_at = now(), cancel_reason = 'Час підтвердження або видачі минув'
          WHERE (status = 'pending' AND expires_at < now())
             OR (status IN ('pending','active') AND end_at<=now() AND handed_over_at IS NULL) RETURNING id`
      );
      if (rows.length) {
        await c.query(`UPDATE deposits SET status = 'expired' WHERE booking_id = ANY($1) AND status = 'pending'`, [rows.map((r) => r.id)]);
      }
      return rows.length;
    });
  }

  async releaseDeposit(bookingId) {
    const { rows } = await this.database.query(
      `UPDATE deposits SET status = 'released', released_at = now()
        WHERE booking_id = $1 AND status IN ('pending', 'held') RETURNING id`,
      [bookingId]
    );
    return rows.length > 0;
  }

  async captureDeposit(bookingId, amount, reason) {
    const { rows } = await this.database.query(
      `UPDATE deposits SET status = 'captured', captured_amount = $2, captured_at = now(), capture_reason = $3
        WHERE booking_id = $1 AND status IN ('pending', 'held') AND amount >= $2 RETURNING id`,
      [bookingId, amount, reason]
    );
    return rows.length > 0;
  }

  async createReview({ bookingId, authorId, targetId, targetRole, rating, comment }) {
    const { rows } = await this.database.query(
      `INSERT INTO reviews (booking_id, author_id, target_id, target_role, rating, comment)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, rating, comment, target_role, created_at`,
      [bookingId, authorId, targetId, targetRole, rating, comment ?? null]
    );
    return camelRow(rows[0]);
  }
}

module.exports = { PgBookingRepository };
