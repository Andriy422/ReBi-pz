// INFRASTRUCTURE: переклад словника бекенда/БД у словник фронтенду.
// БД: vehicle_type = ebike | emoped; vehicle_status = free | rented | …; battery_type = removable | non_removable.
import { createCatalogModel } from '../../domain/entities/catalogModel'

const TYPE = { ebike: 'bike', emoped: 'moped', escooter: 'scooter' }
const STATUS = { free: 'available' }
const BATTERY = { non_removable: 'fixed' }

export const normalizeType = (value) => TYPE[value] ?? value
export const normalizeStatus = (value) => STATUS[value] ?? value
export const normalizeBattery = (value) => BATTERY[value] ?? value

// pg віддає NUMERIC і BIGINT рядками ("250.00", "7"), тому приводимо до чисел
export const toNumber = (value) =>
  value === null || value === undefined || value === '' ? undefined : Number(value)

export function ensureArray(data) {
  if (!Array.isArray(data)) throw new Error('Невірна відповідь API: очікувався масив')
  return data
}

// Елемент GET /api/catalog -> модель каталогу фронтенду
export function mapCatalogDto(dto) {
  return createCatalogModel({
    id: toNumber(dto.id),
    name: dto.name,
    description: dto.description,
    owner: dto.owner,
    inRental: dto.inRental,
    ownerId: dto.ownerId,
    requiresLicense: dto.requiresLicense,
    station: dto.station,
    stationId: dto.stationId,
    photos: dto.photos,
    frames: dto.frames,
    busy: dto.busy,
    brand: dto.brand ?? '',
    type: normalizeType(dto.type),
    rangeKm: toNumber(dto.rangeKm),
    maxSpeedKmh: toNumber(dto.maxSpeedKmh),
    powerW: toNumber(dto.powerW),
    batteryWh: toNumber(dto.batteryWh),
    maxLoadKg: toNumber(dto.maxLoadKg),
    weightKg: toNumber(dto.weightKg),
    batteryType: normalizeBattery(dto.batteryType),
    options: dto.options ?? [],
    minAge: toNumber(dto.minAge),
    pricePerDay: toNumber(dto.pricePerDay),
    pricePerHour: toNumber(dto.pricePerHour),
    pricePerWeek: toNumber(dto.pricePerWeek),
    pricePerMonth: toNumber(dto.pricePerMonth),
    popularity: toNumber(dto.popularity) ?? 0,
    available: dto.available ?? true,
  })
}

// GET /api/auth/me -> користувач фронтенду
export function mapUserDto(dto) {
  return {
    id: dto.id,
    name: dto.fullName || dto.name || dto.email,
    email: dto.email,
    phone: dto.phone,
    emailNotifications: dto.emailNotifications,
    preferredLang: dto.preferredLang,
    role: dto.role ?? 'tenant',
    avatarUrl: dto.avatarUrl ?? null,
  }
}
