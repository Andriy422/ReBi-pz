import { formatDateTime } from './datetime'
import { pluralDays } from './plural'

// Завантажує демо-чек як .txt (без сервера)
export function downloadReceipt(booking) {
  const q = booking.quote
  const lines = [
    'ReBi — чек про бронювання',
    '',
    `Номер: ${booking.id}`,
    `Транспорт: ${booking.modelName}`,
    `Період: ${formatDateTime(booking.start)} — ${formatDateTime(booking.end)}`,
    `Тривалість: ${q.days} ${pluralDays(q.days)}`,
    `Точка видачі: ${booking.location}`,
    '',
    `Оренда: ${q.rental} грн`,
    `Аксесуари: ${q.accessoriesTotal} грн`,
    `Застава: ${q.deposit} грн`,
    `Разом: ${q.total} грн`,
    '',
    'Демо-чек: не є фінансовим документом.',
  ]
  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `rebi-chek-${booking.id}.txt`
  a.click()
  URL.revokeObjectURL(url)
}
