// INFRASTRUCTURE: довідники: станції та аксесуари.
const { camelRows, camelRow, buildSet } = require('../db/sql');
const { notFound } = require('../../domain/errors');

class PgReferenceRepository {
  constructor({ database }) {
    this.database = database;
  }

  async listStations({ city } = {}) {
    const params = [];
    let cityFilter = '';
    if (city) {
      params.push(city);
      cityFilter = `AND city = $${params.length}`;
    }
    const { rows } = await this.database.query(
      `SELECT id, owner_id, name, address, city, district, latitude, longitude, working_hours
         FROM rental_stations WHERE is_active ${cityFilter} ORDER BY id`,
      params
    );
    return camelRows(rows);
  }

  async listAccessories({ includeInactive = false } = {}) {
    const { rows } = await this.database.query(
      `SELECT id, code, name_ua, name_en, base_price, price_type, currency, is_active
         FROM accessories ${includeInactive ? '' : 'WHERE is_active'} ORDER BY id`
    );
    return camelRows(rows);
  }

  async findAccessoriesByIds(ids) {
    if (ids.length === 0) return [];
    const { rows } = await this.database.query(
      `SELECT id, code, base_price, price_type, currency FROM accessories WHERE id = ANY($1) AND is_active`,
      [ids]
    );
    return camelRows(rows);
  }

  async createAccessory({ code, nameUa, nameEn, basePrice, priceType }) {
    const { rows } = await this.database.query(
      `INSERT INTO accessories (code, name_ua, name_en, base_price, price_type)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, code, name_ua, name_en, base_price, price_type, currency, is_active`,
      [code, nameUa, nameEn, basePrice, priceType]
    );
    return camelRow(rows[0]);
  }

  async updateAccessory(id, data) {
    const { sets, values } = buildSet(
      { nameUa: 'name_ua', nameEn: 'name_en', basePrice: 'base_price', priceType: 'price_type', isActive: 'is_active' },
      data,
      2
    );
    if (sets.length === 0) throw notFound('Немає полів для оновлення');
    const { rows } = await this.database.query(
      `UPDATE accessories SET ${sets.join(', ')} WHERE id = $1
       RETURNING id, code, name_ua, name_en, base_price, price_type, currency, is_active`,
      [id, ...values]
    );
    return rows[0] ? camelRow(rows[0]) : null;
  }
}

module.exports = { PgReferenceRepository };
