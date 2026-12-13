// INFRASTRUCTURE: популярні моделі = бренд+модель з найбільшою кількістю бронювань.
const { VehicleModelRepository } = require('../../domain/repositories/VehicleModelRepository');
const { VehicleModel } = require('../../domain/entities/VehicleModel');

class PgVehicleModelRepository extends VehicleModelRepository {
  constructor({ database }) {
    super();
    this.database = database;
  }

  async findPopular(limit) {
    const { rows } = await this.database.query(
      `SELECT v.brand, v.model, v.type,
              COUNT(b.id) AS bookings_count,
              (SELECT p.url FROM vehicle_photos p
                 JOIN vehicles v2 ON v2.id = p.vehicle_id
                WHERE v2.brand = v.brand AND v2.model = v.model AND v2.type = v.type
                  AND v2.moderation_status = 'approved' AND NOT v2.is_blocked
                ORDER BY p.is_cover DESC, p.sort_order, p.id LIMIT 1) AS image_url
         FROM vehicles v
         LEFT JOIN bookings b ON b.vehicle_id = v.id AND b.status IN ('active', 'completed')
        WHERE v.moderation_status = 'approved' AND NOT v.is_blocked AND v.status <> 'retired'
        GROUP BY v.brand, v.model, v.type
        ORDER BY bookings_count DESC, v.brand, v.model
        LIMIT $1`,
      [limit]
    );
    return rows.map(
      (r) =>
        new VehicleModel({
          brand: r.brand,
          model: r.model,
          type: r.type,
          bookingsCount: r.bookings_count,
          imageUrl: r.image_url,
        })
    );
  }
}

module.exports = { PgVehicleModelRepository };
