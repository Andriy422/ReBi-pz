export function availableFor(model, start, hours, station) {
  if (station && !String(station).split(',').includes(String(model.stationId))) return false
  if (!start) return true
  const from = Date.parse(start)
  if (hours == null) {
    return Number.isFinite(from) && !model.busy.some(([a, b]) => Date.parse(a) <= from && Date.parse(b) > from)
  }
  const to = from + Number(hours) * 3600000
  if (!Number.isFinite(to) || to <= from || (hours < 24 && !model.pricePerHour)) return false
  return !model.busy.some(([a, b]) => Date.parse(a) < to && Date.parse(b) > from)
}
