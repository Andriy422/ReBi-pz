// DOMAIN: сутність «транспорт» у короткому вигляді (маркер на карті).
class Vehicle {
  constructor({ id, type, batteryLevel, status, lat, lng }) {
    Object.assign(this, { id, type, batteryLevel, status, lat, lng });
  }
}
module.exports = { Vehicle };
