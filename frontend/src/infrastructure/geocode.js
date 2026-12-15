export async function findPickup(address, signal) {
  const q = address.trim().replace(/^львів,?\s+/i, '').replace(/^вул\.\s*/i, '')
  const params = new URLSearchParams({ q, bbox: '23.85,49.74,24.2,49.95', limit: '6' })
  const response = await fetch('https://photon.komoot.io/api/?' + params, { signal })
  if (!response.ok) throw new Error('Address search unavailable')
  const { features } = await response.json()
  const number = q.match(/\d+[а-яіїєa-z]?(?:\/\d+)?$/i)?.[0]?.toLowerCase()
  const match = features.find(({ properties: p }) =>
    (!number || p.housenumber?.toLowerCase() === number) &&
    (!p.city || ['Львів', 'Lviv'].includes(p.city)))
  if (!match) return null
  const [longitude, latitude] = match.geometry.coordinates
  return { latitude, longitude }
}
