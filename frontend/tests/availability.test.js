import test from 'node:test'
import assert from 'node:assert/strict'
import { availableFor } from '../src/domain/catalog/availability.js'

const model = { stationId: 3, pricePerHour: 50, busy: [['2027-05-02T10:00Z', '2027-05-02T12:00Z']] }
test('Суміжні оренди дозволені, перетини виключено', () => {
  for (const [hour, expected] of [
    ['09', true],
    ['10', false],
    ['11', false],
    ['12', true],
  ]) {
    assert.equal(availableFor(model, '2027-05-02T' + hour + ':00Z', 1, '3'), expected)
  }
  assert.equal(availableFor(model, '2027-05-02T09:00Z', 5, '3'), false)
})
test('Фільтри станції, часу і погодинного тарифу', () => {
  assert.equal(availableFor(model, '', 24, '2'), false)
  assert.equal(availableFor(model, '', 24, '3'), true)
  assert.equal(availableFor(model, 'invalid', 1, ''), false)
  assert.equal(availableFor({ ...model, pricePerHour: null }, '2027-05-02T12:00Z', 1, ''), false)
})

test('Пошук за початком без прихованого терміну оренди', () => {
  const daily = { ...model, pricePerHour: null }
  assert.equal(availableFor(daily, '2027-05-02T09:00Z', null, ''), true)
  assert.equal(availableFor(daily, '2027-05-02T10:00Z', null, ''), false)
  assert.equal(availableFor(daily, '2027-05-02T12:00Z', null, ''), true)
})
