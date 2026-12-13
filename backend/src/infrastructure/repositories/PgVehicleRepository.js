// INFRASTRUCTURE: реалізація порту VehicleRepository через Postgres.
const { VehicleRepository } = require('../../domain/repositories/VehicleRepository');
const { Vehicle } = require('../../domain/entities/Vehicle');

class PgVehicleRepository extends VehicleRepository {
  constructor({ database }) {
    super();
    this.database = database;
  }

  // Вільний транспорт для маркерів на карті: схвалений, не заблокований, зараз не в активній оренді
  async findAvailable() {
    const { rows } = await this.database.query(
      `SELECT v.id, v.type, v.status,
              t.battery_level_pct                AS battery_level,
              COALESCE(t.latitude,  s.latitude)  AS lat,
              COALESCE(t.longitude, s.longitude) AS lng
         FROM vehicles v
         LEFT JOIN vehicle_telemetry t ON t.vehicle_id = v.id
         LEFT JOIN rental_stations   s ON s.id = v.current_station_id
        WHERE v.status = 'free'
          AND v.moderation_status = 'approved'
          AND NOT v.is_blocked
          AND NOT EXISTS (
                SELECT 1 FROM bookings b
                 WHERE b.vehicle_id = v.id AND b.status = 'active'
                   AND now() <@ tstzrange(b.start_at, b.end_at))
        ORDER BY v.id`
    );
    return rows.map(
      (r) =>
        new Vehicle({
          id: r.id,
          type: r.type,
          batteryLevel: r.battery_level,
          status: r.status,
          lat: r.lat === null ? null : Number(r.lat),
          lng: r.lng === null ? null : Number(r.lng),
        })
    );
  }
}

module.exports = { PgVehicleRepository };
