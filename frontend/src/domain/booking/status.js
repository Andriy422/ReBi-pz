// DOMAIN: стани бронювання та таймер. Чисті функції.
export const bookingStatusLabels = {
  upcoming: 'Очікує початку',
  active: 'Активна',
  completed: 'Завершена',
  cancelled: 'Скасована',
}

export function getBookingPhase(booking, now = Date.now()) {
  if (booking.status === 'cancelled') return 'cancelled'
  if (booking.status === 'finished') return 'completed'
  if (now >= Date.parse(booking.end)) return 'completed'
  if (now >= Date.parse(booking.start)) return 'active'
  return 'upcoming'
}

// «Поточні» = ще не почалась або триває
export const isCurrentBooking = (booking, now = Date.now()) =>
  ['upcoming', 'active'].includes(getBookingPhase(booking, now))

// Скасувати можна лише ту оренду, яка ще не почалась
export const canCancelBooking = (booking, now = Date.now()) => getBookingPhase(booking, now) === 'upcoming'

// Продовжити й завершити можна лише активну оренду
export const canExtendBooking = (booking, now = Date.now()) => getBookingPhase(booking, now) === 'active'
export const canFinishBooking = canExtendBooking

const pad = (n) => String(n).padStart(2, '0')

// 93784000 мс -> "1 д 02:03:04"
export function formatRemaining(ms) {
  const total = Math.max(0, Math.floor(ms / 1000))
  const d = Math.floor(total / 86400)
  const h = Math.floor((total % 86400) / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return `${d > 0 ? `${d} д ` : ''}${pad(h)}:${pad(m)}:${pad(s)}`
}
