// DOMAIN: розрахунок продовження активної оренди.
import { calculateQuote } from './pricing'

export function quoteExtension(booking, extraHours) {
  const rates = booking.rates ?? {}
  const model = { type: booking.type, pricePerDay: rates.pricePerDay ?? 0, pricePerHour: rates.pricePerHour }
  const newEnd = new Date(Date.parse(booking.end) + extraHours * 36e5).toISOString()

  const quote = calculateQuote(
    model,
    { start: booking.start, end: newEnd, accessories: [...booking.accessories] },
    { checkStart: false },
  )
  if (!quote.valid) return { ...quote, newEnd }
  return { ...quote, newEnd, extraCost: quote.total - booking.quote.total }
}
