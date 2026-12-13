// INFRASTRUCTURE: публічний каталог (фільтри, сортування, картка транспорту).
const { camelRows, camelRow } = require('../db/sql');

const FROM = `
  FROM vehicles v
  JOIN vehicle_options o ON o.vehicle_id = v.id
  JOIN vehicle_tariffs t ON t.vehicle_id = v.id
  JOIN users u ON u.id = v.owner_id
  LEFT JOIN rental_stations s ON s.id = v.current_station_id
  LEFT JOIN LATERAL (
    SELECT url FROM vehicle_photos p WHERE p.vehicle_id = v.id
     ORDER BY p.is_cover DESC, p.sort_order, p.id LIMIT 1
  ) ph ON TRUE`;

const PUBLIC_WHERE = `v.moderation_status = 'approved' AND NOT v.is_blocked
  AND v.status NOT IN ('retired', 'maintenance')
  AND NOT u.is_blacklisted AND u.deleted_at IS NULL`;

const ITEM_COLUMNS = `
  v.id, v.type, v.brand, v.model, v.year, v.title_ua, v.title_en,
  v.min_driver_age, v.requires_license,
  o.range_km, o.max_speed_kmh, o.max_payload_kg, o.power_watts, o.battery_type,
  o.has_luggage_rack, o.has_child_seat, o.has_second_battery,
  t.price_hour, t.price_day, t.price_week, t.price_month, t.deposit_amount, t.currency,
  s.id AS station_id, s.name AS station_name, s.address AS station_address,
  s.latitude AS station_lat, s.longitude AS station_lng,
  u.rating_as_landlord, u.reviews_count_as_landlord,
  ph.url AS cover_url`;

// Сортування лише з білого списку
const SORTS = {
  price_asc: 'price_day_eq ASC NULLS LAST, v.id ASC',
  price_desc: 'price_day_eq DESC NULLS LAST, v.id ASC',
  range_desc: 'o.range_km DESC, v.id ASC',
  newest: 'v.created_at DESC, v.id DESC',
};

const RANGE_BUCKETS = {
  lt40: 'o.range_km < 40',
  '40-70': 'o.range_km >= 40 AND o.range_km < 70',
  '70plus': 'o.range_km >= 70',
};

class PgCatalogRepository {
  constructor({ database }) {
    this.database = database;
  }

  async search(f) {
    const where = [PUBLIC_WHERE];
    const params = [];
    const add = (sql, value) => {
      params.push(value);
      where.push(sql.replace('?', `$${params.length}`));
    };

    if (f.type) add('v.type = ?', f.type);
    if (f.rangeBucket) where.push(RANGE_BUCKETS[f.rangeBucket]);
    if (f.minSpeed !== undefined) add('o.max_speed_kmh >= ?', f.minSpeed);
    if (f.maxSpeed !== undefined) add('o.max_speed_kmh <= ?', f.maxSpeed);
    if (f.minPayload !== undefined) add('o.max_payload_kg >= ?', f.minPayload);
    if (f.batteryType) add('o.battery_type = ?', f.batteryType);
    if (f.luggageRack) where.push('o.has_luggage_rack');
    if (f.childSeat) where.push('o.has_child_seat');
    if (f.secondBattery) where.push('o.has_second_battery');
    if (f.maxPriceDay !== undefined) add('t.price_day <= ?', f.maxPriceDay);
    if (f.maxPriceWeek !== undefined) add('t.price_week <= ?', f.maxPriceWeek);
    if (f.stationId !== undefined) add('v.current_station_id = ?', f.stationId);
    if (f.from && f.to) {
      params.push(f.from, f.to);
      where.push(`NOT EXISTS (
        SELECT 1 FROM bookings b
         WHERE b.vehicle_id = v.id AND b.status IN ('pending', 'active')
           AND tstzrange(b.start_at, b.end_at) && tstzrange($${params.length - 1}::timestamptz, $${params.length}::timestamptz))`);
    }

    params.push(f.limit, f.offset);
    const { rows } = await this.database.query(
      `SELECT ${ITEM_COLUMNS},
              COALESCE(t.price_day, t.price_week / 7, t.price_month / 30) AS price_day_eq,
              COUNT(*) OVER() AS total
       ${FROM}
       WHERE ${where.join(' AND ')}
       ORDER BY ${SORTS[f.sort] || SORTS.newest}
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );
    return { items: camelRows(rows).map(({ total, priceDayEq, ...i }) => i), total: rows[0] ? rows[0].total : 0 };
  }

  async getCard(id) {
    const [main, photos, busy] = await Promise.all([
      this.database.query(
        `SELECT ${ITEM_COLUMNS},
                v.description_ua, v.description_en,
                o.vehicle_weight_kg, o.battery_capacity_ah, o.battery_capacity_wh,
                u.full_name AS owner_name
         ${FROM} WHERE v.id = $1 AND ${PUBLIC_WHERE}`,
        [id]
      ),
      this.database.query(
        `SELECT id, url, is_cover, is_360 FROM vehicle_photos WHERE vehicle_id = $1 ORDER BY is_cover DESC, sort_order, id`,
        [id]
      ),
      this.database.query(
        `SELECT start_at, end_at FROM bookings
          WHERE vehicle_id = $1 AND status IN ('pending', 'active') AND end_at > now() ORDER BY start_at`,
        [id]
      ),
    ]);
    if (!main.rows[0]) return null;
    return { ...camelRow(main.rows[0]), photos: camelRows(photos.rows), busyPeriods: camelRows(busy.rows) };
  }
}

module.exports = { PgCatalogRepository };
