// INFRASTRUCTURE: «популярні моделі» з реальної схеми (таблиці vehicle_models у БД немає).
// Популярність = кількість активних і завершених бронювань транспорту.
const { VehicleModelRepository } = require('../../domain/repositories/VehicleModelRepository');
const { VehicleModel } = require('../../domain/entities/VehicleModel');

const TYPE = { ebike: 'bike', emoped: 'moped' };

function toModel(r) {
  return new VehicleModel({
    id: Number(r.id),
    name: r.name, brand: r.brand, model: r.model, bookingsCount: r.bookings_count, imageUrl: r.image_url,
    type: TYPE[r.type] ?? r.type,
    rangeKm: Number(r.range_km),
    maxSpeedKmh: Number(r.max_speed_kmh),
    powerW: Number(r.power_watts),
    pricePerDay: Number(r.price_per_day),
    isPopular: true,
  });
}

class PgVehicleModelRepository extends VehicleModelRepository {
  constructor({ database }) {
    super();
    this.database = database;
  }

  async findPopular(limit) {
    const { rows } = await this.database.query(
      `SELECT v.id::int AS id, v.brand, v.model,
              (SELECT url FROM vehicle_photos WHERE vehicle_id=v.id ORDER BY is_cover DESC, sort_order,id LIMIT 1) AS image_url,
              COALESCE(v.title_ua, v.brand || ' ' || v.model) AS name,
              v.type::text AS type,
              o.range_km, o.max_speed_kmh, o.power_watts,
              t.price_day AS price_per_day,
              COUNT(b.id)::int AS bookings_count
         FROM vehicles v
         JOIN vehicle_options o ON o.vehicle_id = v.id
         JOIN vehicle_tariffs t ON t.vehicle_id = v.id AND t.price_day IS NOT NULL
         LEFT JOIN bookings b   ON b.vehicle_id = v.id AND b.status IN ('active', 'completed')
        WHERE v.moderation_status IN ('approved','published')
          AND NOT v.is_blocked
          AND v.status <> 'retired'
        GROUP BY v.id, o.vehicle_id, t.vehicle_id
        ORDER BY bookings_count DESC, v.id
        LIMIT $1`,
      [limit]
    );
    return rows.map(toModel);
  }
}

module.exports = { PgVehicleModelRepository, toModel };
