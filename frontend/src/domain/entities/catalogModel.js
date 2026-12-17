import { t } from '../../language.js'
// DOMAIN: сутність «Модель каталогу» (те, що фільтруємо й показуємо в каталозі).
export const BatteryType = Object.freeze({ REMOVABLE: 'removable', FIXED: 'fixed' })

export const batteryLabels = {
  removable: t('З’ємний акумулятор', 'Removable battery'),
  fixed: t('Нез’ємний акумулятор', 'Fixed battery'),
}

export const optionLabels = {
  rack: t('Багажник', 'Luggage rack'),
  childSeat: t('Дитяче крісло', 'Child seat'),
  secondBattery: t('Другий акумулятор', 'Second battery'),
}

export const rangeLabels = {
  short: t('до 40 км', 'under 40 km'),
  mid: t('40–70 км', '40–70 km'),
  long: t('понад 70 км', 'over 70 km'),
}

export function createCatalogModel({
  id,
  name,
  brand,
  type,
  rangeKm,
  maxSpeedKmh,
  powerW,
  batteryWh,
  maxLoadKg,
  weightKg,
  batteryType,
  options = [],
  minAge,
  pricePerDay,
  pricePerHour,
  pricePerWeek,
  pricePerMonth,
  popularity = 0,
  available = true,
  description,
  stationId,
  station,
  inRental,
  ownerId,
  owner,
  requiresLicense,
  photos = [],
  frames = [],
  busy = [],
}) {
  return Object.freeze({
    id,
    name,
    brand,
    type,
    rangeKm,
    maxSpeedKmh,
    powerW,
    batteryWh,
    maxLoadKg,
    weightKg,
    batteryType,
    options: Object.freeze([...options]),
    minAge,
    pricePerDay,
    pricePerHour,
    pricePerWeek,
    pricePerMonth,
    popularity,
    available,
    description,
    stationId,
    station,
    inRental,
  ownerId,
    owner,
    requiresLicense,
    photos,
    frames,
    busy,
  })
}
