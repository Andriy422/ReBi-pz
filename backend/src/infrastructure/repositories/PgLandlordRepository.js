// INFRASTRUCTURE: кабінет орендодавця: транспорт, станції, телеметрія, календар, аналітика.
const { camelRows, camelRow, buildSet } = require('../db/sql');
const { notFound, badRequest, conflict } = require('../../domain/errors');

const VEHICLE_FIELDS = {
  type: 'type',
  brand: 'brand',
  model: 'model',
  year: 'year',
  titleUa: 'title_ua',
  titleEn: 'title_en',
  descriptionUa: 'description_ua',
  descriptionEn: 'description_en',
  currentStationId: 'current_station_id',
  minDriverAge: 'min_driver_age',
  requiresLicense: 'requires_license',
  gpsDeviceId: 'gps_device_id',
};
const OPTION_FIELDS = {
  rangeKm: 'range_km',
  maxSpeedKmh: 'max_speed_kmh',
  maxPayloadKg: 'max_payload_kg',
  vehicleWeightKg: 'vehicle_weight_kg',
  powerWatts: 'power_watts',
  batteryCapacityAh: 'battery_capacity_ah',
  batteryCapacityWh: 'battery_capacity_wh',
  batteryType: 'battery_type',
  hasLuggageRack: 'has_luggage_rack',
  hasChildSeat: 'has_child_seat',
  hasSecondBattery: 'has_second_battery',
};

const STATION_FIELDS = {
  name: 'name',
  address: 'address',
  city: 'city',
  district: 'district',
  latitude: 'latitude',
  longitude: 'longitude',
  workingHours: 'working_hours',
  isActive: 'is_active',
};

async function requireOwnedVehicle(client, ownerId, id) {
  const { rows } = await client.query(
    `SELECT id FROM vehicles WHERE id = $1 AND owner_id = $2 AND status <> 'retired' FOR UPDATE`,
    [id, ownerId]
  );
  if (!rows.length) throw notFound('Транспорт не знайдено');
}

class PgLandlordRepository {
  constructor({ database }) {
    this.database = database;
  }

  async stationUsable(stationId, ownerId) {
    const { rows } = await this.database.query(
      'SELECT 1 FROM rental_stations WHERE id = $1 AND is_active AND (owner_id IS NULL OR owner_id = $2)',
      [stationId, ownerId]
    );
    return rows.length > 0;
  }

  async listVehicles(ownerId) {
    const { rows } = await this.database.query(
      `SELECT v.id, v.type, v.brand, v.model, v.title_ua, v.title_en, v.status,
              v.moderation_status, v.moderation_comment, v.is_blocked, v.blocked_reason,
              v.current_station_id, v.created_at,
              (SELECT COALESCE(json_agg(json_build_object(
                'id',b.id,'status',b.status,'startAt',b.start_at,'endAt',b.end_at,'handedOverAt',b.handed_over_at,
                'counterpartName',u.full_name,'totalAmount',b.total_amount)
                ORDER BY b.handed_over_at DESC NULLS LAST,b.start_at),'[]')
               FROM bookings b JOIN users u ON u.id=b.tenant_id
               WHERE b.vehicle_id=v.id AND b.status IN ('pending','active')) AS reservations,
              CASE
                WHEN v.status = 'maintenance' THEN v.status::text
                WHEN EXISTS (SELECT 1 FROM bookings b WHERE b.vehicle_id = v.id AND b.status = 'active'
                              AND b.handed_over_at IS NOT NULL) THEN 'rented'
                WHEN EXISTS (SELECT 1 FROM bookings b WHERE b.vehicle_id = v.id
                              AND b.status IN ('pending', 'active') AND b.end_at > now()) THEN 'booked'
                ELSE v.status::text
              END AS display_status,
              tel.battery_level_pct, tel.latitude AS last_lat, tel.longitude AS last_lng, tel.recorded_at AS telemetry_at,
              t.price_hour, t.price_day, t.price_week, t.price_month, t.deposit_amount,
              (SELECT url FROM vehicle_photos p WHERE p.vehicle_id = v.id
                ORDER BY p.is_cover DESC, p.sort_order, p.id LIMIT 1) AS cover_url
         FROM vehicles v
         LEFT JOIN vehicle_tariffs   t   ON t.vehicle_id   = v.id
         LEFT JOIN vehicle_telemetry tel ON tel.vehicle_id = v.id
        WHERE v.owner_id = $1 AND v.status <> 'retired'
        ORDER BY v.id DESC`,
      [ownerId]
    );
    return camelRows(rows);
  }

  async getOwnedFull(ownerId, id) {
    const v = await this.database.query(
      `SELECT v.*, o.range_km, o.max_speed_kmh, o.max_payload_kg, o.vehicle_weight_kg, o.power_watts,
              o.battery_capacity_ah, o.battery_capacity_wh, o.battery_type,
              o.has_luggage_rack, o.has_child_seat, o.has_second_battery,
              t.price_hour, t.price_day, t.price_week, t.price_month, t.deposit_amount, t.currency
         FROM vehicles v
         LEFT JOIN vehicle_options o ON o.vehicle_id = v.id
         LEFT JOIN vehicle_tariffs t ON t.vehicle_id = v.id
        WHERE v.id = $1 AND v.owner_id = $2 AND v.status <> 'retired'`,
      [id, ownerId]
    );
    if (!v.rows[0]) return null;
    const [photos, docs] = await Promise.all([
      this.database.query('SELECT id, url, is_cover, is_360, sort_order FROM vehicle_photos WHERE vehicle_id = $1 ORDER BY is_cover DESC, sort_order, id', [id]),
      this.database.query('SELECT id, doc_type, original_name, mime_type, uploaded_at FROM vehicle_documents WHERE vehicle_id = $1 ORDER BY id', [id]),
    ]);
    return { ...camelRow(v.rows[0]), photos: camelRows(photos.rows), documents: camelRows(docs.rows) };
  }

  async createVehicle(ownerId, { vehicle, options, tariffs }) {
    return this.database.transaction(async (c) => {
      const v = await c.query(
        `INSERT INTO vehicles (owner_id, type, brand, model, year, title_ua, title_en, description_ua, description_en,
                               current_station_id, min_driver_age, requires_license, gps_device_id, moderation_status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'published') RETURNING id`,
        [
          ownerId, vehicle.type, vehicle.brand, vehicle.model, vehicle.year ?? null,
          vehicle.titleUa ?? null, vehicle.titleEn ?? null, vehicle.descriptionUa ?? null, vehicle.descriptionEn ?? null,
          vehicle.currentStationId ?? null, vehicle.minDriverAge, vehicle.requiresLicense, vehicle.gpsDeviceId ?? null,
        ]
      );
      const id = v.rows[0].id;
      await c.query(
        `INSERT INTO vehicle_options (vehicle_id, range_km, max_speed_kmh, max_payload_kg, vehicle_weight_kg, power_watts,
                battery_capacity_ah, battery_capacity_wh, battery_type, has_luggage_rack, has_child_seat, has_second_battery)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
        [
          id, options.rangeKm, options.maxSpeedKmh, options.maxPayloadKg, options.vehicleWeightKg ?? null, options.powerWatts,
          options.batteryCapacityAh ?? null, options.batteryCapacityWh ?? null, options.batteryType,
          options.hasLuggageRack ?? false, options.hasChildSeat ?? false, options.hasSecondBattery ?? false,
        ]
      );
      await c.query(
        `INSERT INTO vehicle_tariffs (vehicle_id, price_hour, price_day, price_week, price_month, deposit_amount)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [id, tariffs.priceHour ?? null, tariffs.priceDay ?? null, tariffs.priceWeek ?? null, tariffs.priceMonth ?? null, tariffs.depositAmount ?? 0]
      );
      return id;
    });
  }

  async updateVehicle(ownerId, id, { vehicle = {}, options = {}, tariffs = null }) {
    return this.database.transaction(async (c) => {
      await requireOwnedVehicle(c, ownerId, id);

      const vSet = buildSet(VEHICLE_FIELDS, vehicle, 2);
      const oSet = buildSet(OPTION_FIELDS, options, 2);
      const extra = ["moderation_status = CASE WHEN moderation_status='rejected' THEN moderation_status ELSE 'published' END"];
      const allSets = [...vSet.sets, ...extra];
      if (allSets.length) await c.query(`UPDATE vehicles SET ${allSets.join(', ')} WHERE id = $1`, [id, ...vSet.values]);
      if (oSet.sets.length) await c.query(`UPDATE vehicle_options SET ${oSet.sets.join(', ')} WHERE vehicle_id = $1`, [id, ...oSet.values]);
      if (tariffs) await this._writeTariffs(c, id, tariffs);
      return false;
    });
  }

  async _writeTariffs(c, id, t) {
    await c.query(
      `UPDATE vehicle_tariffs SET price_hour = $2, price_day = $3, price_week = $4, price_month = $5, deposit_amount = $6
        WHERE vehicle_id = $1`,
      [id, t.priceHour ?? null, t.priceDay ?? null, t.priceWeek ?? null, t.priceMonth ?? null, t.depositAmount ?? 0]
    );
  }

  async updateTariffs(ownerId, id, tariffs) {
    return this.database.transaction(async (c) => {
      await requireOwnedVehicle(c, ownerId, id);
      await this._writeTariffs(c, id, tariffs);
    });
  }

  async setStatus(ownerId, id, status) {
    return this.database.transaction(async (c) => {
      // validate_new_booking takes a shared lock on this row before inserting.
      await requireOwnedVehicle(c, ownerId, id);
      if (status !== 'free') {
        const open = await c.query(
          `SELECT 1 FROM bookings WHERE vehicle_id = $1 AND status IN ('pending', 'active') LIMIT 1`,
          [id]
        );
        if (open.rows.length) throw conflict('Спочатку завершіть оренду або скасуйте відкриті бронювання.');
      }
      await c.query('UPDATE vehicles SET status = $2 WHERE id = $1', [id, status]);
      return true;
    });
  }

  async addPhotos(ownerId, id, urls, frames = false) {
    return this.database.transaction(async (c) => {
      await requireOwnedVehicle(c, ownerId, id);
      const state = await c.query(
        'SELECT COUNT(*)::int AS cnt, COALESCE(MAX(sort_order), -1) AS max_order, BOOL_OR(is_cover) AS has_cover FROM vehicle_photos WHERE vehicle_id = $1',
        [id]
      );
      let { cnt, max_order: order, has_cover: hasCover } = state.rows[0];
      if (cnt + urls.length > 15) throw badRequest('Не більше 15 фото на один транспорт');
      const added = [];
      for (const url of urls) {
        order += 1;
        const isCover = !frames && !hasCover;
        hasCover = true;
        const r = await c.query(
          'INSERT INTO vehicle_photos (vehicle_id, url, sort_order, is_cover, is_360) VALUES ($1,$2,$3,$4,$5) RETURNING id, url, is_cover',
          [id, url, order, isCover, frames]
        );
        added.push(camelRow(r.rows[0]));
      }
      return added;
    });
  }

  async deletePhoto(ownerId, id, photoId) {
    return this.database.transaction(async (c) => {
      await requireOwnedVehicle(c, ownerId, id);
      const del = await c.query('DELETE FROM vehicle_photos WHERE id = $1 AND vehicle_id = $2 RETURNING url, is_cover', [photoId, id]);
      if (!del.rows[0]) throw notFound('Фото не знайдено');
      if (del.rows[0].is_cover) {
        await c.query(
          `UPDATE vehicle_photos SET is_cover = TRUE
            WHERE id = (SELECT id FROM vehicle_photos WHERE vehicle_id = $1 ORDER BY sort_order, id LIMIT 1)`,
          [id]
        );
      }
      return del.rows[0].url;
    });
  }

  async addDocument(ownerId, id, { docType, storageKey, originalName, mimeType }) {
    return this.database.transaction(async (client) => {
      await requireOwnedVehicle(client, ownerId, id);
      const { rows } = await client.query(
        `INSERT INTO vehicle_documents (vehicle_id, doc_type, storage_key, original_name, mime_type)
         VALUES ($1,$2,$3,$4,$5) RETURNING id, doc_type, original_name, mime_type, uploaded_at`,
        [id, docType, storageKey, originalName ?? null, mimeType ?? null]
      );
      // нові документи після відмови: повертаємо в чергу модерації
      await client.query(
        `UPDATE vehicles SET moderation_status = 'pending', moderation_comment = NULL
          WHERE id = $1 AND moderation_status = 'rejected'`,
        [id]
      );
      return camelRow(rows[0]);
    });
  }

  // ---- станції ----
  async listStations(ownerId) {
    const { rows } = await this.database.query(
      `SELECT id, name, address, city, district, latitude, longitude, working_hours, is_active
         FROM rental_stations WHERE owner_id IS NOT DISTINCT FROM $1 ORDER BY id`,
      [ownerId]
    );
    return camelRows(rows);
  }

  async createStation(ownerId, s) {
    if (ownerId != null) {
      const existing = await this.database.query(
        `SELECT id, name, address, city, district, latitude, longitude, working_hours, is_active
           FROM rental_stations
          WHERE owner_id = $1 AND is_active AND lower(trim(address)) = lower(trim($2))
            AND district IS NOT DISTINCT FROM $3
            AND abs(latitude - $4) < 0.0001 AND abs(longitude - $5) < 0.0001
          ORDER BY id LIMIT 1`,
        [ownerId, s.address, s.district ?? null, s.latitude, s.longitude]
      );
      if (existing.rows.length) return camelRow(existing.rows[0]);
    }
    const { rows } = await this.database.query(
      `INSERT INTO rental_stations (owner_id, name, address, city, latitude, longitude, working_hours, district)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING id, name, address, city, district, latitude, longitude, working_hours, is_active`,
      [ownerId, s.name, s.address, s.city ?? 'Lviv', s.latitude, s.longitude, s.workingHours ? JSON.stringify(s.workingHours) : null, s.district ?? null]
    );
    return camelRow(rows[0]);
  }

  async updateStation(ownerId, id, data) {
    const patch = { ...data };
    if (patch.workingHours !== undefined) patch.workingHours = JSON.stringify(patch.workingHours);
    const { sets, values } = buildSet(STATION_FIELDS, patch, 3);
    if (sets.length === 0) throw badRequest('Немає полів для оновлення');
    const { rows } = await this.database.query(
      `UPDATE rental_stations SET ${sets.join(', ')} WHERE id = $1 AND owner_id IS NOT DISTINCT FROM $2
       RETURNING id, name, address, city, district, latitude, longitude, working_hours, is_active`,
      [id, ownerId, ...values]
    );
    return rows[0] ? camelRow(rows[0]) : null;
  }

  // ---- IoT ----
  async reportTelemetry({ gpsDeviceId, batteryLevelPct, latitude, longitude, recordedAt }) {
    return this.database.transaction(async (c) => {
      const v = await c.query('SELECT id FROM vehicles WHERE gps_device_id = $1', [gpsDeviceId]);
      if (!v.rows[0]) return false;
      const id = v.rows[0].id;
      await c.query(
        `INSERT INTO vehicle_telemetry (vehicle_id, battery_level_pct, latitude, longitude, recorded_at)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (vehicle_id) DO UPDATE
           SET battery_level_pct = EXCLUDED.battery_level_pct, latitude = EXCLUDED.latitude,
               longitude = EXCLUDED.longitude, recorded_at = EXCLUDED.recorded_at
         WHERE vehicle_telemetry.recorded_at <= EXCLUDED.recorded_at`,
        [id, batteryLevelPct ?? null, latitude ?? null, longitude ?? null, recordedAt]
      );
      await c.query(
        `INSERT INTO vehicle_telemetry_history (vehicle_id, battery_level_pct, latitude, longitude, recorded_at)
         VALUES ($1,$2,$3,$4,$5)`,
        [id, batteryLevelPct ?? null, latitude ?? null, longitude ?? null, recordedAt]
      );
      return true;
    });
  }

  // ---- календар та аналітика ----
  async calendar(ownerId, { from, to, vehicleId }) {
    const params = [ownerId, from, to];
    let vehicleFilter = '';
    if (vehicleId) {
      params.push(vehicleId);
      vehicleFilter = `AND b.vehicle_id = $${params.length}`;
    }
    const { rows } = await this.database.query(
      `SELECT b.id, b.vehicle_id, v.brand, v.model, b.status, b.start_at, b.end_at, b.returned_at,
              tu.full_name AS tenant_name
         FROM bookings b
         JOIN vehicles v ON v.id = b.vehicle_id
         JOIN users tu ON tu.id = b.tenant_id
        WHERE b.landlord_id = $1 AND b.status <> 'cancelled'
          AND tstzrange(b.start_at, b.end_at) && tstzrange($2::timestamptz, $3::timestamptz) ${vehicleFilter}
        ORDER BY b.start_at`,
      params
    );
    return camelRows(rows);
  }

  async analytics(ownerId, { from, to }) {
    const [summary, byModel, deposits] = await Promise.all([
      this.database.query(
        `SELECT COUNT(*) AS rentals_count, COALESCE(SUM(total_amount), 0) AS rental_income
           FROM bookings
          WHERE landlord_id = $1 AND status = 'completed' AND returned_at >= $2 AND returned_at < $3`,
        [ownerId, from, to]
      ),
      this.database.query(
        `SELECT v.brand, v.model, COUNT(*) AS rentals_count, COALESCE(SUM(b.total_amount), 0) AS income
           FROM bookings b JOIN vehicles v ON v.id = b.vehicle_id
          WHERE b.landlord_id = $1 AND b.status = 'completed' AND b.returned_at >= $2 AND b.returned_at < $3
          GROUP BY v.brand, v.model ORDER BY rentals_count DESC, income DESC LIMIT 10`,
        [ownerId, from, to]
      ),
      this.database.query(
        `SELECT COALESCE(SUM(d.captured_amount), 0) AS deposit_captured
           FROM deposits d JOIN bookings b ON b.id = d.booking_id
          WHERE b.landlord_id = $1 AND d.status = 'captured' AND d.captured_at >= $2 AND d.captured_at < $3`,
        [ownerId, from, to]
      ),
    ]);
    return {
      rentalsCount: summary.rows[0].rentals_count,
      rentalIncome: summary.rows[0].rental_income,
      depositCaptured: deposits.rows[0].deposit_captured,
      popularModels: camelRows(byModel.rows),
    };
  }
}

module.exports = { PgLandlordRepository };
