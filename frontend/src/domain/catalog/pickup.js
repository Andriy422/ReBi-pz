export function inLviv({ latitude, longitude }) {
  return latitude >= 49.74 && latitude <= 49.95 && longitude >= 23.85 && longitude <= 24.2
}

export function validAddress(value) {
  const text = value.trim()
  return text.length >= 5 && /\p{L}{3}/u.test(text) && /\d/.test(text)
}

export function publicPickups(stations, models) {
  const counts = new Map()
  for (const m of models) {
    if (m.available) counts.set(m.stationId, (counts.get(m.stationId) || 0) + 1)
  }
  const groups = new Map()
  for (const s of stations) {
    if (!counts.has(s.id) || !inLviv(s)) continue
    const pin = s.address === pinAddress(s)
    if (!pin && !validAddress(s.address)) continue
    const key = s.address.toLowerCase().replace(/^(вул\.?|вулиця)\s+/u, '').replace(/[\s,]+/g, '')
    if (!groups.has(key)) groups.set(key, { ...s, ids: [], count: 0 })
    const group = groups.get(key)
    group.ids.push(s.id)
    group.count += counts.get(s.id)
  }
  return [...groups.values()]
}

export function pinAddress({ latitude, longitude }) {
  return Number(latitude).toFixed(5) + ', ' + Number(longitude).toFixed(5)
}
