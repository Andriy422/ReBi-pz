import { Link } from 'react-router-dom'
import { t } from '../../../language'
import { useApi, useAction } from '../../hooks/useApi'
import { formatDateTime } from '../../utils/datetime'
import { bookingLabel } from '../../utils/bookingLabels'
import { BookingActions } from './Bookings'

export function Reservations({ items, action }) {
  if (!items?.length) return <small>{t('Відкритих заявок немає', 'No open requests')}</small>
  return (
    <div className="stack">
      {items.map((b) => (
        <section className="reservation" key={b.id}>
          <strong>{bookingLabel(b)}</strong>
          <p>
            №{b.id} · {b.counterpartName || t('Орендар', 'Renter')} · {b.totalAmount} {t('грн', 'UAH')}
          </p>
          <small>
            {formatDateTime(b.startAt)} — {formatDateTime(b.endAt)}
          </small>
          {b.handedOverAt && (
            <p>
              {t('Видано', 'Handed over')} · {formatDateTime(b.handedOverAt)}
            </p>
          )}
          <BookingActions booking={b} side="landlord" action={action} />
          <Link className="thread-link" to={'/booking/' + b.id}>
            {t('Деталі й листування →', 'Details and messages →')}
          </Link>
        </section>
      ))}
    </div>
  )
}

export function OwnerReservations({ id }) {
  const action = useAction()
  const { data, error, loading } = useApi('landlord/vehicles', action.version, 15000)
  if (loading) return <p>{t('Завантаження…', 'Loading…')}</p>
  return (
    <>
      {(error || action.error) && (
        <p role="alert">{action.error || t('Заявки недоступні', 'Requests unavailable')}</p>
      )}
      {data && <Reservations items={data.find((v) => v.id === id)?.reservations} action={action} />}
    </>
  )
}
