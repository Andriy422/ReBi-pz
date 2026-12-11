// INFRASTRUCTURE: реалізація порту VehicleRepository через Postgres.
const { VehicleRepository } = require('../../domain/repositories/VehicleRepository');
const { Vehicle } = require('../../domain/entities/Vehicle');

class PgVehicleRepository extends VehicleRepository {
  constructor({ database }) {
    super();
    this.database = database;
  }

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
    ORDER BY v.id`
);
  }
}

module.exports = { PgVehicleRepository };
