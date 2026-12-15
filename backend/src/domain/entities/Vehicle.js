// DOMAIN: сутність «транспорт» у короткому вигляді (маркер на карті).
class Vehicle {
  constructor({ id, type, batteryLevel, status, lat, lng }) {
    if (!['bike','moped','scooter'].includes(type)) throw new Error('Невідомий тип транспорту');
    Object.assign(this, { id, type, batteryLevel, status, lat, lng });
  }
  isAvailable() { return this.status === 'available'; }
}
module.exports = { Vehicle };
