import test from 'node:test'
import assert from 'node:assert/strict'
import { searchDistrict } from '../src/domain/catalog/location.js'
import {
  activeFilterChips,
  applyFilters,
  defaultFilters,
  getRangeBucket,
  removeFilterChip,
  sortModels,
} from '../src/domain/catalog/filters.js'

const bike = {
  id: 1,
  name: 'City',
  brand: 'Himo',
  type: 'bike',
  rangeKm: 40,
  maxSpeedKmh: 25,
  powerW: 250,
  maxLoadKg: 120,
  pricePerDay: 300,
  minAge: 14,
  batteryType: 'removable',
  options: ['rack', 'childSeat'],
  available: true,
  popularity: 5,
}
const moped = {
  id: 2,
  name: 'Express',
  brand: 'Fada',
  type: 'moped',
  rangeKm: 80,
  maxSpeedKmh: 45,
  powerW: 1500,
  maxLoadKg: 150,
  pricePerDay: 450,
  minAge: 16,
  batteryType: 'fixed',
  options: ['rack'],
  available: false,
  popularity: 1,
}
const models = [bike, moped]
const select = (patch) => applyFilters(models, { ...defaultFilters, ...patch })

test('Початковий район, усі райони, явний вибір і точка на карті', () => {
  for (const [query, expected] of [
    ['', 'frankivskyi'],
    ['district=', ''],
    ['district=sykhivskyi', 'sykhivskyi'],
    ['station=2', ''],
  ])
    assert.equal(searchDistrict(new URLSearchParams(query)), expected)
})

test('Текст, тип і бренд застосовуються разом', () => {
  assert.deepEqual(select({ query: '  hIMO ciTy ', types: ['bike'], brands: ['Himo'] }), [bike])
  assert.deepEqual(select({ types: ['moped'], brands: ['Himo'] }), [])
  assert.deepEqual(select({ types: ['bike', 'moped'] }), models)
})

test('Запас ходу, швидкість, потужність, ціна, вік і навантаження враховують межі', () => {
  assert.deepEqual([39, 40, 70, 71].map(getRangeBucket), ['short', 'mid', 'mid', 'long'])
  for (const patch of [
    { ranges: ['mid'] },
    { speed: [25, 30] },
    { power: [0, 250] },
    { price: [250, 300] },
    { driverAge: 14 },
  ])
    assert.deepEqual(select(patch), [bike])
  assert.deepEqual(defaultFilters.power, [0, 4000])
  assert.deepEqual(select({ maxLoad: 120 }), [bike])
  assert.deepEqual(select({ maxLoad: 150 }), models)
  assert.deepEqual(select({ maxLoad: 110 }), [])
})

test('Акумулятор, комплект і доступність', () => {
  assert.deepEqual(select({ batteries: ['fixed'] }), [moped])
  assert.deepEqual(select({ options: ['rack', 'childSeat'] }), [bike])
  assert.deepEqual(select({ onlyAvailable: true }), [bike])
})

test('Видалення застосованих фільтрів відновлює початковий набір', () => {
  let filters = { ...defaultFilters, types: ['bike'], query: 'City', price: [100, 350], onlyAvailable: true }
  for (const chip of activeFilterChips(filters)) filters = removeFilterChip(filters, chip.id)
  assert.deepEqual(filters, defaultFilters)
})

test('Сортування не змінює вхідний список', () => {
  for (const key of ['newest', 'priceDesc', 'rangeDesc']) assert.deepEqual(sortModels(models, key), [moped, bike])
  for (const key of ['priceAsc', 'popular']) assert.deepEqual(sortModels(models, key), [bike, moped])
  assert.deepEqual(models, [bike, moped])
})
