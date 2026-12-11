import { useEffect, useMemo, useState } from 'react'
import Button from '../Button'
import { container } from '../../../di/container'
import { quoteExtension } from '../../../domain/booking/extension'
import { formatDateTime } from '../../utils/datetime'
import { pluralDays } from '../../utils/plural'
import './Account.css'

const OPTIONS = [1, 2, 3, 6, 12, 24, 48]
const label = (h) => (h < 24 ? `${h} год` : `${h / 24} ${pluralDays(h / 24)}`)

// Модальне вікно «Продовжити оренду»
export default function ExtendDialog({ booking, onClose, onExtended }) {
  const [hours, setHours] = useState(OPTIONS[0])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const quote = useMemo(() => quoteExtension(booking, hours), [booking, hours])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const confirm = async () => {
    setBusy(true)
    setError(null)
    try {
      const updated = await container.extendBooking({ id: booking.id, extraHours: hours })
      onExtended(updated)
    } catch {
      setError('Не вдалося продовжити оренду. Спробуйте ще раз.')
      setBusy(false)
    }
  }

  return (
    <div className="dialog__overlay" onClick={onClose}>
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="extend-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="extend-title">Продовжити оренду</h2>
        <p>{booking.modelName}</p>

        <label className="dialog__field">
          <span>На скільки продовжити</span>
          <select value={hours} onChange={(e) => setHours(Number(e.target.value))}>
            {OPTIONS.map((h) => (
              <option key={h} value={h}>
                {label(h)}
              </option>
            ))}
          </select>
        </label>

        {quote.valid ? (
          <dl className="dialog__rows">
            <div>
              <dt>Поточне завершення</dt>
              <dd>{formatDateTime(booking.end)}</dd>
            </div>
            <div>
              <dt>Нове завершення</dt>
              <dd>{formatDateTime(quote.newEnd)}</dd>
            </div>
            <div>
              <dt>Додатково до сплати</dt>
              <dd>{quote.extraCost} грн</dd>
            </div>
          </dl>
        ) : (
          <p className="dialog__error">{quote.error}</p>
        )}

        {error && <p className="dialog__error">{error}</p>}

        <div className="dialog__actions">
          <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
            Скасувати
          </Button>
          <Button type="button" onClick={confirm} disabled={busy || !quote.valid}>
            {busy ? 'Зачекайте…' : 'Продовжити'}
          </Button>
        </div>
      </div>
    </div>
  )
}
