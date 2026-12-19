import { dailyEquivalent } from './rates.js'
import { t } from '../../language.js'
// DOMAIN: чиста логіка фільтрації, сортування та «чипів» каталогу.
// Не залежить від React і від того, звідки прийшли дані (мок чи API).
import { vehicleTypeLabel } from '../entities/vehicle.js'
import { batteryLabels, optionLabels, rangeLabels } from '../entities/catalogModel.js'

export const SPEED_RANGE = { min: 10, max: 60, step: 5 } // км/год
export const POWER_RANGE = { min: 0, max: 4000, step: 50 } // Вт
export const PRICE_RANGE = { min: 0, max: 1000, step: 10 } // грн/доба
export const LOAD_RANGE = { min: 0, max: 200, step: 10 } // кг

export const defaultFilters = Object.freeze({
  query: '',
  types: [],
  brands: [],
  ranges: [], // 'short' | 'mid' | 'long'
  speed: [SPEED_RANGE.min, SPEED_RANGE.max],
  power: [POWER_RANGE.min, POWER_RANGE.max],
  price: [PRICE_RANGE.min, PRICE_RANGE.max],
  maxLoad: 0,
  batteries: [], // 'removable' | 'fixed'
  options: [], // 'rack' | 'childSeat' | 'secondBattery' | 'helmet' | 'lock'
  driverAge: null, // 14 | 16 | 18
  onlyAvailable: false,
})

export const sortOptions = [
  {value:'newest',label:t('Спершу нові','Newest first')},
  { value: 'popular', label: t('Популярні', 'Popular') },
  { value: 'priceAsc', label: t('Спершу дешевші', 'Lowest price') },
  { value: 'priceDesc', label: t('Спершу дорожчі', 'Highest price') },
  { value: 'rangeDesc', label: t('Більший запас ходу', 'Longest range') },
]

export function getRangeBucket(rangeKm) {
  if (rangeKm < 40) return 'short'
  if (rangeKm <= 70) return 'mid'
  return 'long'
}

// діапазон «не обмежений», якщо повзунки на краях
const isFull = (value, range) => value[0] <= range.min && value[1] >= range.max
const inRange = (n, value) => n >= value[0] && n <= value[1]

export function applyFilters(models, f) {
  const q = f.query.trim().toLowerCase()

  return models.filter((m) => {
    if (q && !`${m.brand} ${m.name}`.toLowerCase().includes(q)) return false
    if (f.types.length && !f.types.includes(m.type)) return false
    if (f.brands.length && !f.brands.includes(m.brand)) return false
    if (f.ranges.length && !f.ranges.includes(getRangeBucket(m.rangeKm))) return false
    if (!isFull(f.speed, SPEED_RANGE) && !inRange(m.maxSpeedKmh, f.speed)) return false
    if (!isFull(f.power, POWER_RANGE) && !inRange(m.powerW, f.power)) return false
    if (!isFull(f.price, PRICE_RANGE) && !inRange(dailyEquivalent(m), f.price)) return false
    if (f.maxLoad > 0 && (m.maxLoadKg ?? Infinity) > f.maxLoad) return false
    if (f.batteries.length && !f.batteries.includes(m.batteryType)) return false
    if (f.options.length && !f.options.every((o) => m.options.includes(o))) return false
    if (f.driverAge !== null && m.minAge > f.driverAge) return false
    if (f.onlyAvailable && !m.available) return false
    return true
  })
}

export function sortModels(models, sort) {
  const list = [...models]
  switch (sort) {
    case 'newest':return list.sort((a,b)=>b.id-a.id)
    case 'priceAsc':
      return list.sort((a, b) => dailyEquivalent(a) - dailyEquivalent(b))
    case 'priceDesc':
      return list.sort((a, b) => dailyEquivalent(b) - dailyEquivalent(a))
    case 'rangeDesc':
      return list.sort((a, b) => b.rangeKm - a.rangeKm)
    default:
      return list.sort((a, b) => b.popularity - a.popularity)
  }
}

// «Чипи» застосованих фільтрів: [{ id, label }]
export function activeFilterChips(f) {
  const chips = []
  if (f.query.trim()) chips.push({ id: 'query', label: `«${f.query.trim()}»` })
  f.types.forEach((t) => chips.push({ id: `type:${t}`, label: vehicleTypeLabel[t] }))
  f.brands.forEach((b) => chips.push({ id: `brand:${b}`, label: b }))
  f.ranges.forEach((r) => chips.push({ id: `range:${r}`, label: rangeLabels[r] }))
  if (!isFull(f.speed, SPEED_RANGE)) chips.push({ id: 'speed', label: `${f.speed[0]}–${f.speed[1]} ${t('км/год', 'km/h')}` })
  if (!isFull(f.power, POWER_RANGE)) chips.push({ id: 'power', label: `${f.power[0]}–${f.power[1]} ${t('Вт', 'W')}` })
  if (f.maxLoad > 0) chips.push({ id: 'load', label: t(`навантаження до ${f.maxLoad} кг`, `load up to ${f.maxLoad} kg`) })
  f.batteries.forEach((b) => chips.push({ id: `battery:${b}`, label: batteryLabels[b] }))
  f.options.forEach((o) => chips.push({ id: `option:${o}`, label: optionLabels[o] }))
  if (f.driverAge !== null) chips.push({ id: 'age', label: t(`вік від ${f.driverAge}`, `age ${f.driverAge}+`) })
  if (!isFull(f.price, PRICE_RANGE)) chips.push({ id: 'price', label: `${f.price[0]}–${f.price[1]} ${t('грн', 'UAH')}` })
  if (f.onlyAvailable) chips.push({ id: 'available', label: t('Лише вільні', 'Available only') })
  return chips
}

export function removeFilterChip(f, id) {
  const [kind, value] = id.split(':')
  switch (kind) {
    case 'query':
      return { ...f, query: '' }
    case 'type':
      return { ...f, types: f.types.filter((v) => v !== value) }
    case 'brand':
      return { ...f, brands: f.brands.filter((v) => v !== value) }
    case 'range':
      return { ...f, ranges: f.ranges.filter((v) => v !== value) }
    case 'speed':
      return { ...f, speed: defaultFilters.speed }
    case 'power':
      return { ...f, power: defaultFilters.power }
    case 'load':
      return { ...f, maxLoad: 0 }
    case 'battery':
      return { ...f, batteries: f.batteries.filter((v) => v !== value) }
    case 'option':
      return { ...f, options: f.options.filter((v) => v !== value) }
    case 'age':
      return { ...f, driverAge: null }
    case 'price':
      return { ...f, price: defaultFilters.price }
    case 'available':
      return { ...f, onlyAvailable: false }
    default:
      return f
  }
}
