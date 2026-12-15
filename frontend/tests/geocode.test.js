import test from 'node:test'
import assert from 'node:assert/strict'
import { findPickup } from '../src/infrastructure/geocode.js'

test('Пошук у Львові враховує номер будинку та порядок координат', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({
    features: [
      { properties: { city: 'Львів' }, geometry: { coordinates: [24, 49.8] } },
      { properties: { city: 'Львів', housenumber: '103' }, geometry: { coordinates: [24.002717, 49.825211] } },
    ],
  }))
  assert.deepEqual(await findPickup('Генерала Чупринки 103'), { latitude: 49.825211, longitude: 24.002717 })
  assert.equal(await findPickup('Генерала Чупринки 105'), null)
})
