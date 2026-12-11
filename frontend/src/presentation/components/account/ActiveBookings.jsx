import { useState } from 'react'
import { Link } from 'react-router-dom'
import Button from '../Button'
import ConfirmDialog from './ConfirmDialog'
import ExtendDialog from './ExtendDialog'
import { container } from '../../../di/container'
import { useNow } from '../../hooks/useNow'
import { useToast } from '../../hooks/useToast'
import { formatDateTime } from '../../utils/datetime'
import {
  bookingStatusLabels,
  canCancelBooking,
  canExtendBooking,
  formatRemaining,
  getBookingPhase,
  isCurrentBooking,
} from '../../../domain/booking/status'
import './Account.css'

export default function ActiveBookings({ bookings, onChanged }) {
  const now = useNow()
  const { show } = useToast()
  const [dialog, setDialog] = useState(null) // { type: 'cancel' | 'finish' | 'extend', booking }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const current = bookings.filter((b) => isCurrentBooking(b, now))

  const closeDialog = () => {
    setDialog(null)
    setError(null)
  }

  const run = async (action, message) => {
    setBusy(true)
    setError(null)
    try {
      await action()
      show(message)
      setDialog(null)
      onChanged()
    } catch {
      setError('Не вдалося виконати дію. Спробуйте ще раз.')
    } finally {
      setBusy(false)
    }
  }

  if (current.length === 0) {
    return (
      <div className="acc-empty">
        <h2>У вас немає активних бронювань</h2>
        <p>Оберіть транспорт у каталозі й забронюйте його.</p>
        <Button to="/catalog">До каталогу</Button>
      </div>
    )
  }

  return (
    <>
      {current.map((b) => {
        const phase = getBookingPhase(b, now)
        const timer =
          phase === 'upcoming'
            ? `Початок через ${formatRemaining(Date.parse(b.start) - now)}`
            : `Залишилось: ${formatRemaining(Date.parse(b.end) - now)}`

        return (
          <article key={b.id} className="booking">
            <div className="booking__photo">фото</div>
            <div className="booking__info">
              <span className={`acc-badge acc-badge--${phase}`}>{bookingStatusLabels[phase]}</span>
              <h2>{b.modelName}</h2>
              <p>
                {b.location}
                {b.returnLocation && b.returnLocation !== b.location ? ` → ${b.returnLocation}` : ''}
              </p>
              <p>
                {formatDateTime(b.start)} — {formatDateTime(b.end)}
              </p>
              <strong>{timer}</strong>
            </div>
            <div className="booking__actions">
              <Link className="btn btn--primary" to={`/booking/${b.id}`}>
                Деталі
              </Link>
              {canExtendBooking(b, now) && (
                <>
                  <Button type="button" variant="secondary" onClick={() => setDialog({ type: 'extend', booking: b })}>
                    Продовжити
                  </Button>
                  <Button type="button" variant="secondary" onClick={() => setDialog({ type: 'finish', booking: b })}>
                    Завершити
                  </Button>
                </>
              )}
              {canCancelBooking(b, now) && (
                <Button type="button" variant="secondary" onClick={() => setDialog({ type: 'cancel', booking: b })}>
                  Скасувати
                </Button>
              )}
            </div>
          </article>
        )
      })}

      {dialog?.type === 'cancel' && (
        <ConfirmDialog
          title="Скасувати бронювання?"
          text="Застава буде повернена протягом 1–3 днів."
          confirmLabel="Так, скасувати"
          danger
          busy={busy}
          error={error}
          onConfirm={() =>
            run(() => container.cancelBooking(dialog.booking.id), 'Бронювання скасовано. Застава буде повернена протягом 1–3 днів')
          }
          onCancel={closeDialog}
        />
      )}

      {dialog?.type === 'finish' && (
        <ConfirmDialog
          title="Завершити оренду?"
          text="Поверніть транспорт у точку повернення. Дострокове завершення не зменшує вартість."
          confirmLabel="Так, завершити"
          cancelLabel="Ні, продовжити їхати"
          busy={busy}
          error={error}
          onConfirm={() =>
            run(() => container.finishBooking(dialog.booking.id), 'Оренду завершено. Дякуємо, що обрали ReBi!')
          }
          onCancel={closeDialog}
        />
      )}

      {dialog?.type === 'extend' && (
        <ExtendDialog
          booking={dialog.booking}
          onClose={closeDialog}
          onExtended={() => {
            show('Оренду продовжено')
            setDialog(null)
            onChanged()
          }}
        />
      )}
    </>
  )
}
