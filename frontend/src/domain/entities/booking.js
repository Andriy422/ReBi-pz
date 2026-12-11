// DOMAIN: сутність «Бронювання».
// status: 'confirmed' | 'cancelled' | 'finished'
export function createBooking({
  id,
  modelId,
  modelName,
  type,
  start,
  end,
  location,
  returnLocation,
  accessories = [],
  rates = {},
  quote,
  status = 'confirmed',
  endedAt = null,
  createdAt = new Date().toISOString(),
}) {
  return Object.freeze({
    id,
    modelId,
    modelName,
    type,
    start,
    end,
    location,
    returnLocation: returnLocation ?? location,
    accessories: Object.freeze([...accessories]),
    rates: Object.freeze({ ...rates }),
    quote,
    status,
    endedAt,
    createdAt,
  })
}
