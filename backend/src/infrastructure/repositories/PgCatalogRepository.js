// INFRASTRUCTURE: каталог транспорту для фронтенду (GET /api/catalog, /api/catalog/:id).
const TYPE = { ebike: 'bike', emoped: 'moped' };
const BATTERY = { removable: 'removable', non_removable: 'fixed' };

const num = (v) => (v === null || v === undefined ? null : Number(v));

// рядок БД -> DTO каталогу (формат описано у docs/API-CONTRACT.md)
function toCatalogItem(r) {
  const options = [];
  if (r.has_luggage_rack) options.push('rack');
  if (r.has_child_seat) options.push('childSeat');
  if (r.has_second_battery) options.push('secondBattery');

  return {
    id: Number(r.id),
    name: r.name,
    description: r.description_ua,
    ownerId: r.owner_id,
    stationId: r.current_station_id,
    station: r.station,
    owner: r.owner,
    inRental: r.in_rental,
    requiresLicense: r.requires_license,
    photos: r.photos,
    frames: r.frames,
    busy: r.busy,
    brand: r.brand,
    type: TYPE[r.type] ?? r.type,
    rangeKm: num(r.range_km),
    maxSpeedKmh: num(r.max_speed_kmh),
    powerW: num(r.power_watts),
    batteryWh: num(r.battery_capacity_wh),
    maxLoadKg: num(r.max_payload_kg),
    weightKg: num(r.vehicle_weight_kg),
    batteryType: BATTERY[r.battery_type] ?? r.battery_type,
    options,
    minAge: num(r.min_driver_age),
    pricePerDay: num(r.price_day),
    pricePerHour: num(r.price_hour),
    pricePerWeek: num(r.price_week),
    pricePerMonth: num(r.price_month),
    popularity: num(r.popularity) ?? 0,
    available: Boolean(r.available),
  };
}

const PUBLIC_FILTER = `WHERE v.moderation_status IN ('approved','published')
     AND NOT v.is_blocked
     AND (v.current_station_id IS NULL OR EXISTS (SELECT 1 FROM rental_stations s WHERE s.id=v.current_station_id AND s.is_active))
     AND v.status NOT IN ('retired','maintenance')
     AND EXISTS (SELECT 1 FROM users u WHERE u.id=v.owner_id AND NOT u.is_blacklisted AND u.deleted_at IS NULL)`;

const SELECT = `
  SELECT v.id::int AS id,
         COALESCE(v.title_ua, v.brand || ' ' || v.model) AS name,
         v.brand, v.owner_id, v.description_ua, v.requires_license, v.current_station_id,
         (SELECT name FROM rental_stations WHERE id=v.current_station_id AND is_active) AS station,
         (SELECT split_part(full_name,' ',1) FROM users WHERE id=v.owner_id) AS owner,
         ARRAY(SELECT url FROM vehicle_photos WHERE vehicle_id=v.id AND NOT is_360 ORDER BY is_cover DESC,sort_order,id) AS photos,
         ARRAY(SELECT url FROM vehicle_photos WHERE vehicle_id=v.id AND is_360 ORDER BY sort_order,id) AS frames,
         (SELECT COALESCE(json_agg(json_build_array(start_at,end_at) ORDER BY start_at),'[]') FROM bookings
          WHERE vehicle_id=v.id AND status IN ('pending','active') AND end_at>now()) AS busy,
         v.type::text AS type,
         v.min_driver_age,
         EXISTS (SELECT 1 FROM bookings bh WHERE bh.vehicle_id=v.id AND bh.status='active' AND bh.handed_over_at IS NOT NULL) AS in_rental,
         (v.status = 'free' AND NOT EXISTS (SELECT 1 FROM bookings b2
            WHERE b2.vehicle_id=v.id AND b2.status IN ('pending','active') AND (b2.handed_over_at IS NOT NULL OR (b2.start_at<=now() AND b2.end_at>now())))) AS available,
         o.range_km, o.max_speed_kmh, o.power_watts, o.battery_capacity_wh,
         o.max_payload_kg, o.vehicle_weight_kg, o.battery_type::text AS battery_type,
         o.has_luggage_rack, o.has_child_seat, o.has_second_battery,
         t.price_day, t.price_hour, t.price_week, t.price_month,
         COUNT(b.id)::int AS popularity
    FROM vehicles v
    JOIN vehicle_options o ON o.vehicle_id = v.id
    JOIN vehicle_tariffs t ON t.vehicle_id = v.id
    LEFT JOIN bookings b   ON b.vehicle_id = v.id AND b.status IN ('active', 'completed')
   ${PUBLIC_FILTER}`;

const GROUP = ' GROUP BY v.id, o.vehicle_id, t.vehicle_id';

class PgCatalogRepository {
  constructor({ database }) {
    this.database = database;
  }

  async publicPages(id = null) {
    const { rows } = await this.database.query(`
      SELECT v.id, COALESCE(v.title_ua, v.brand || ' ' || v.model) AS name,
             v.type, o.range_km, o.max_speed_kmh, o.power_watts, o.max_payload_kg,
             o.battery_capacity_wh, t.price_hour, t.price_day, t.price_week, t.price_month,
             greatest(v.updated_at,t.updated_at) AS modified,
             CASE WHEN $1::bigint IS NOT NULL THEN v.description_ua END AS description_ua,
             (SELECT name FROM rental_stations WHERE id=v.current_station_id AND is_active) AS station,
             CASE WHEN $1::bigint IS NOT NULL THEN ARRAY(
               SELECT url FROM vehicle_photos WHERE vehicle_id=v.id AND NOT is_360
               ORDER BY is_cover DESC,sort_order,id) END AS photos
        FROM vehicles v
        JOIN vehicle_options o ON o.vehicle_id=v.id
        JOIN vehicle_tariffs t ON t.vehicle_id=v.id
        ${PUBLIC_FILTER} AND ($1::bigint IS NULL OR v.id=$1)
        ORDER BY v.id DESC`, [id]);
    return rows.map(row => ({ ...toCatalogItem(row), modified: row.modified }));
  }

  async findAll() {
    const { rows } = await this.database.query(`${SELECT}${GROUP} ORDER BY v.id`);
    return rows.map(toCatalogItem);
  }

  async findById(id) {
    const { rows } = await this.database.query(`${SELECT} AND v.id = $1${GROUP}`, [id]);
    return rows.length ? toCatalogItem(rows[0]) : null;
  }
}

module.exports = { PgCatalogRepository, toCatalogItem };
