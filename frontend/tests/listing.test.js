import test from 'node:test'
import assert from 'node:assert/strict'
import { publicPickups, validAddress, pinAddress } from '../src/domain/catalog/pickup.js'
import { availableFor } from '../src/domain/catalog/availability.js'
import { rentalDurations, rateLabel, dailyEquivalent } from '../src/domain/catalog/rates.js'

test('Кожен окремий тариф дає доступну тривалість і правильну одиницю', () => {
  for (const [unit, hours, label] of [
    ['Hour', 1, 'год'], ['Day', 24, 'добу'], ['Week', 168, 'тиждень'], ['Month', 720, 'місяць'],
  ]) {
    const model = { ['pricePer' + unit]: 300 }
    assert.equal(rentalDurations(model)[0], hours)
    assert.equal(rateLabel(model), '300 грн/' + label)
    assert.equal(dailyEquivalent(model), 300 / (hours / 24))
  }
  const mixed = rentalDurations({ pricePerHour: 20, pricePerMonth: 3000 })
  assert.ok(mixed.includes(1) && mixed.includes(720) && !mixed.includes(24))
})

test('Карта об’єднує адреси, підтримує координати й відкидає порожні та хибні точки', () => {
  const point = { latitude: 49.84, longitude: 24.03 }
  const stations = ['Кульпарківська 151', 'вул. Кульпарківська, 151', 'def', 'Ринок 1', pinAddress(point)]
    .map((address, i) => ({ id: i + 1, address, ...point }))
  const models = stations.map(({ id }) => ({ stationId: id, available: id !== 4 }))
  const groups = publicPickups(stations, models)
  assert.deepEqual(groups.map((s) => s.ids), [[1, 2], [5]])
  assert.equal(groups[0].count, 2)
  assert.equal(availableFor(models[1], '', null, groups[0].ids.join(',')), true)
  assert.equal(validAddress('12345'), false)
  assert.equal(validAddress('вул. Бандери, 15А'), true)
})
