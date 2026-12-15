import { t } from '../../language.js'
// DOMAIN: сутність «Транспорт» на фронтенді. Без React і без fetch.
export const VehicleType = Object.freeze({ BIKE: 'bike', MOPED: 'moped', SCOOTER: 'scooter' })

export const vehicleTypeLabel = {
  [VehicleType.BIKE]: t('Електровелосипед', 'E-bike'),
  [VehicleType.MOPED]: t('Електромопед', 'Electric moped'),
  [VehicleType.SCOOTER]: t('Електросамокат', 'Electric scooter'),
}

export function createVehicle({ id, type, batteryLevel, status, lat, lng }) {
  return Object.freeze({ id, type, batteryLevel, status, lat, lng })
}

export function getVehicleLabel(vehicle) {
  return vehicleTypeLabel[vehicle.type] ?? t('Транспорт', 'Vehicle')
}
