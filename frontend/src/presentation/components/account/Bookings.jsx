import { t } from '../../../language'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApi, useAction } from '../../hooks/useApi'
import { formatDateTime } from '../../utils/datetime'
import Button from '../Button'

import { bookingLabel } from '../../utils/bookingLabels'

export function BookingActions({ booking: b, side, action }) {
  const [extra, setExtra] = useState(1)
  const base = 'bookings/' + b.id
  const started = Date.parse(b.startAt) <= new Date().getTime()
  const tenant = side === 'tenant'
  function cancel() {
    const reason = tenant
      ? window.confirm(t('Скасувати бронювання?', 'Cancel booking?')) &&
        t('Скасовано орендарем', 'Cancelled by renter')
      : window.prompt(t('Вкажіть причину скасування', 'Enter a cancellation reason'))
    if (reason) action.post(base + '/cancel', { reason })
  }
  if (!['pending', 'active'].includes(b.status)) return null
  return (
    <div className="tools">
      {side === 'landlord' && b.status === 'pending' && (
        <Button disabled={action.busy} onClick={() => action.post('landlord/' + base + '/confirm')}>
          {t('Підтвердити', 'Confirm')}
        </Button>
      )}
      {side === 'landlord' && b.status === 'active' && !b.handedOverAt && (
        <>
          <Button
            disabled={action.busy || !started || Date.parse(b.endAt) <= new Date().getTime()}
            onClick={() =>
              window.confirm(t('Транспорт уже передано орендарю?', 'Has the renter received the vehicle?')) &&
              action.post('landlord/' + base + '/handover')
            }
          >
            {t('Передано в оренду', 'Mark as handed over')}
          </Button>
          {!started && (
            <small>
              {t('Видача з', 'Handover from')} {formatDateTime(b.startAt)}
            </small>
          )}
        </>
      )}
      {side === 'landlord' && b.handedOverAt && (
        <Button
          disabled={action.busy}
          onClick={() =>
            window.confirm(t('Ви отримали транспорт назад?', 'Have you received the vehicle back?')) &&
            action.post(base + '/complete')
          }
        >
          {t('Підтвердити повернення', 'Confirm return')}
        </Button>
      )}
      {!b.handedOverAt && (
        <Button variant="secondary" disabled={action.busy} onClick={cancel}>
          {side === 'landlord' && b.status === 'pending'
            ? t('Відхилити заявку', 'Decline request')
            : t('Скасувати', 'Cancel')}
        </Button>
      )}
      {tenant && b.status === 'active' && Date.parse(b.endAt) > new Date().getTime() && (
        <>
          <select
            aria-label={t('Продовжити на', 'Extend by')}
            value={extra}
            onChange={(e) => setExtra(Number(e.target.value))}
          >
            {[1, 2, 3, 6, 12, 24, 48, 168].map((n) => (
              <option key={n} value={n}>
                +{n}
                {t(' год', ' hr')}
              </option>
            ))}
          </select>
          <Button
            variant="secondary"
            disabled={action.busy}
            onClick={() =>
              window.confirm(
                t(
                  'Продовжити оренду з перерахунком вартості за тарифом?',
                  'Extend and recalculate the cost using the current rate?',
                ),
              ) &&
              action.post(base + '/extend', {
                endAt: new Date(Date.parse(b.endAt) + extra * 3600000).toISOString(),
              })
            }
          >
            {t('Продовжити', 'Extend')}
          </Button>
        </>
      )}
    </div>
  )
}

export default function Bookings({ side = 'tenant', history = false }) {
  const [page, setPage] = useState(1)
  const action = useAction()
  const stats = useApi(side === 'admin' ? 'admin/stats' : null, action.version)
  const path = side === 'tenant' ? 'bookings' : side + '/bookings'
  const { data, loading, error } = useApi(
    path + '?page=' + page + '&group=' + (side !== 'tenant' ? 'all' : history ? 'history' : 'open'),
    action.version,
    history ? 0 : 20000,
  )
  if (loading) return <p>{t('Завантаження…', 'Loading…')}</p>
  if (error) return <p role="alert">{t('Не вдалося отримати бронювання', 'Unable to load bookings')}</p>
  return (
    <div className="stack">
      {stats.data && (
        <p>
          {t('Усього · ', 'Total · ')}
          {stats.data.total}
          {t(' · Підтверджено · ', ' · Confirmed · ')}
          {stats.data.active}
          {t(' · Завершено · ', ' · Completed · ')}
          {stats.data.completed}
        </p>
      )}
      {action.error && <p role="alert">{action.error}</p>}
      {!data.items.length && <p>{t('Бронювань ще немає.', 'No bookings yet.')}</p>}
      {data.items.map((b) => (
        <article className="panel" key={b.id}>
          <small>
            №{b.id} · {bookingLabel(b)}
          </small>
          <h3>
            <Link to={'/booking/' + b.id}>
              {b.brand} {b.model} ↗
            </Link>
          </h3>
          <p>
            {formatDateTime(b.startAt)} — {formatDateTime(b.endAt)}
          </p>
          <strong>
            {b.totalAmount}
            {t(' грн', ' UAH')}
          </strong>
          {b.counterpartName && (
            <p>
              {side === 'landlord' ? t('Орендар', 'Renter') : t('Власник', 'Owner')} · {b.counterpartName}
            </p>
          )}
          {b.lastMessage && <p className="message-preview">{b.lastMessage}</p>}
          {side !== 'admin' && (
            <Link className="thread-link" to={'/booking/' + b.id}>
              {t('Деталі й листування →', 'Details and messages →')}
            </Link>
          )}
          <BookingActions booking={b} action={action} side={side} />
        </article>
      ))}
      <div className="tools">
        {page > 1 && <Button onClick={() => setPage(page - 1)}>{t('Назад', 'Previous')}</Button>}
        {page < data.pages && <Button onClick={() => setPage(page + 1)}>{t('Далі', 'Next')}</Button>}
      </div>
    </div>
  )
}
