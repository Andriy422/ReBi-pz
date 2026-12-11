// APPLICATION: сценарії бронювання.
import { calculateQuote } from '../../domain/booking/pricing'
import { quoteExtension } from '../../domain/booking/extension'
import { canCancelBooking, canExtendBooking } from '../../domain/booking/status'
import { createBooking } from '../../domain/entities/booking'

// «Розрахувати вартість» (чиста функція, викликається під час заповнення форми)
export function quoteBooking(model, input) {
  return calculateQuote(model, input)
}

export function makeCreateBooking({ bookingRepository }) {
  return async function createBookingUseCase({ model, input }) {
    const quote = calculateQuote(model, input)
    if (!quote.valid) throw new Error(quote.error)

    const booking = createBooking({
      id: null,
      modelId: model.id,
      modelName: model.name,
      type: model.type,
      start: new Date(input.start).toISOString(),
      end: new Date(input.end).toISOString(),
      location: input.location,
      returnLocation: input.returnLocation,
      accessories: input.accessories,
      rates: { pricePerDay: model.pricePerDay, pricePerHour: model.pricePerHour },
      quote,
    })
    return bookingRepository.create(booking)
  }
}

export function makeGetBooking({ bookingRepository }) {
  return (id) => bookingRepository.findById(id)
}

export function makeGetMyBookings({ bookingRepository }) {
  return () => bookingRepository.findAll()
}

export function makeCancelBooking({ bookingRepository }) {
  return async function cancelBooking(id) {
    const booking = await bookingRepository.findById(id)
    if (!booking) throw new Error('Бронювання не знайдено')
    if (!canCancelBooking(booking)) throw new Error('Це бронювання вже не можна скасувати')
    return bookingRepository.update(id, { status: 'cancelled' })
  }
}

export function makeExtendBooking({ bookingRepository }) {
  return async function extendBooking({ id, extraHours }) {
    const booking = await bookingRepository.findById(id)
    if (!booking) throw new Error('Бронювання не знайдено')
    if (!canExtendBooking(booking)) throw new Error('Продовжити можна лише активну оренду')

    const extension = quoteExtension(booking, extraHours)
    if (!extension.valid) throw new Error(extension.error)

    // зберігаємо новий розрахунок без службових полів продовження
    const quote = { ...extension }
    delete quote.newEnd
    delete quote.extraCost
    return bookingRepository.update(id, { end: extension.newEnd, quote })
  }
}

export function makeFinishBooking({ bookingRepository }) {
  return async function finishBooking(id) {
    const booking = await bookingRepository.findById(id)
    if (!booking) throw new Error('Бронювання не знайдено')
    if (!canExtendBooking(booking)) throw new Error('Завершити можна лише активну оренду')
    return bookingRepository.update(id, { status: 'finished', endedAt: new Date().toISOString() })
  }
}
