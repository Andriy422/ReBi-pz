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
    popularity: num(r.popularity) ?? 0,
    available: Boolean(r.available),
  };
}

const SELECT = `
  SELECT v.id::int AS id,
         COALESCE(v.title_ua, v.brand || ' ' || v.model) AS name,
         v.brand,
         v.type::text AS type,
         v.min_driver_age,
         (v.status = 'free') AS available,
         o.range_km, o.max_speed_kmh, o.power_watts, o.battery_capacity_wh,
         o.max_payload_kg, o.vehicle_weight_kg, o.battery_type::text AS battery_type,
         o.has_luggage_rack, o.has_child_seat, o.has_second_battery,
         t.price_day, t.price_hour,
         COUNT(b.id)::int AS popularity
    FROM vehicles v
    JOIN vehicle_options o ON o.vehicle_id = v.id
    JOIN vehicle_tariffs t ON t.vehicle_id = v.id AND t.price_day IS NOT NULL
    LEFT JOIN bookings b   ON b.vehicle_id = v.id AND b.status IN ('active', 'completed')
   WHERE v.moderation_status = 'approved'
     AND NOT v.is_blocked
     AND v.status <> 'retired'`;

const GROUP = ' GROUP BY v.id, o.vehicle_id, t.vehicle_id';

class PgCatalogRepository {
  constructor({ database }) {
    this.database = database;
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
