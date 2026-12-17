import test from 'node:test'
import assert from 'node:assert/strict'
import { claimGuestDraft, listingKey, readDraft, removeDraft } from '../src/infrastructure/listingDraft.js'

test('Чернетки розділені за акаунтом та оголошенням, після входу зберігаються поля гостя', (t) => {
  const data = new Map()
  const original = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  } })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'sessionStorage', original)
    else delete globalThis.sessionStorage
  })
  const draft = { fields: { brand: 'Test', priceHour: '25' }, selected: ['Hour'] }
  data.set(listingKey(), JSON.stringify(draft))
  claimGuestDraft(5)
  assert.deepEqual(readDraft(listingKey(5)), draft)
  for (const key of [listingKey(), listingKey(6), listingKey(5, 1)]) assert.deepEqual(readDraft(key), {})
  data.set(listingKey(), '{}')
  claimGuestDraft(5)
  assert.deepEqual(readDraft(listingKey(5)), draft)
  removeDraft(listingKey(5))
  assert.deepEqual(readDraft(listingKey(5)), {})
})
