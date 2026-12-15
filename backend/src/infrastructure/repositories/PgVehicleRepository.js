// INFRASTRUCTURE: реалізація порту VehicleRepository через Postgres.
const { VehicleRepository } = require('../../domain/repositories/VehicleRepository');
const { Vehicle } = require('../../domain/entities/Vehicle');

// словник БД -> словник API/фронтенду
const TYPE = { ebike: 'bike', emoped: 'moped' };
const STATUS = { free: 'available' };

const num = (v) => (v === null || v === undefined ? null : Number(v));

function toVehicle(r) {
  return new Vehicle({
    id: Number(r.id),
    type: TYPE[r.type] ?? r.type,
    status: STATUS[r.status] ?? r.status,
    batteryLevel: r.battery_level, // SMALLINT приходить числом; null, якщо немає телеметрії
    lat: num(r.lat),
    lng: num(r.lng),
  });
}

class PgVehicleRepository extends VehicleRepository {
  constructor({ database }) {
    super();
    this.database = database;
  }

  async findAvailable() {
    const { rows } = await this.database.query(
      `SELECT v.id::int AS id, v.type::text AS type, v.status::text AS status,
              t.battery_level_pct                AS battery_level,
              COALESCE(t.latitude,  s.latitude)  AS lat,
              COALESCE(t.longitude, s.longitude) AS lng
         FROM vehicles v
         LEFT JOIN vehicle_telemetry t ON t.vehicle_id = v.id
         LEFT JOIN rental_stations   s ON s.id = v.current_station_id
        WHERE v.status = 'free'
          AND v.moderation_status IN ('approved','published')
          AND NOT v.is_blocked
        ORDER BY v.id`
    );
    return rows.map(toVehicle); // раніше результат запиту не повертався
  }
}

module.exports = { PgVehicleRepository, toVehicle };
