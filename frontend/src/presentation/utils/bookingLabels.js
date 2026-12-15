import { t } from '../../language'
export const statusLabels = {
  pending: t('Очікує підтвердження', 'Awaiting confirmation'),
  active: t('Заброньовано · очікує видачі', 'Reserved · awaiting handover'),
  completed: t('Завершено', 'Completed'),
  cancelled: t('Скасовано', 'Cancelled'),
}

export function bookingLabel(booking) {
  if (booking.status === 'active' && booking.handedOverAt) return t('В оренді', 'On rent')
  return statusLabels[booking.status]
}
