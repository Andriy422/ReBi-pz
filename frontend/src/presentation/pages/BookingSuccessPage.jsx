import { t } from '../../language'
import { bookingLabel } from '../utils/bookingLabels'
import { useState } from 'react'
import { postJson } from '../../infrastructure/http/httpClient'
import { useAuth } from '../hooks/useAuth'
import { useParams } from 'react-router-dom'
import { useApi, useAction } from '../hooks/useApi'
import { formatDateTime } from '../utils/datetime'
import { BookingActions } from '../components/account/Bookings'
import PageLayout from '../components/PageLayout'
import Button from '../components/Button'

export default function BookingSuccessPage() {
  const { id } = useParams()
  const { user } = useAuth()
  return <BookingDetails key={user?.id + '-' + id} id={id} />
}
function BookingDetails({ id }) {
  const action = useAction()
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState('')
  async function send(e) {
    e.preventDefault()
    if (!draft.trim() || sending) return
    setSending(true)
    setSendError('')
    try {
      await postJson('/api/bookings/' + b.id + '/messages', { body: draft.trim() })
      setDraft('')
      await action.run(async () => true)
    } catch {
      setSendError(t('Не вдалося надіслати повідомлення', 'Message not sent'))
    } finally {
      setSending(false)
    }
  }
  const { data: b, loading, error } = useApi('bookings/' + encodeURIComponent(id), action.version, 10000)
  const other = b?.myRole === 'tenant' ? b.landlord : b?.tenant
  return (
    <PageLayout>
      <section className="section stack">
        {loading && <p>{t('Завантаження…', 'Loading…')}</p>}
        {error && <p role="alert">{error.message}</p>}
        {b && (
          <article className="panel">
            <small>
              {t('Бронювання №', 'Booking #')}
              {b.id} · {bookingLabel(b)}
            </small>
            <h1>{b.vehicle.title}</h1>
            {b.handedOverAt && (
              <p>
                {t('Передано в оренду', 'Handed over')} · {formatDateTime(b.handedOverAt)}
              </p>
            )}
            {b.returnedAt && (
              <p>
                {t('Повернуто', 'Returned')} · {formatDateTime(b.returnedAt)}
              </p>
            )}
            {b.expiresAt && (
              <p>
                {t('Очікуємо підтвердження до ', 'Awaiting confirmation by ')}
                {formatDateTime(b.expiresAt)}
              </p>
            )}
            <p>
              {t('Видача · ', 'Pick-up · ')}
              {formatDateTime(b.startAt)} · {b.pickupStation.address}
            </p>
            <p>
              {t('Повернення · ', 'Return · ')}
              {formatDateTime(b.endAt)} · {b.returnStation.address}
            </p>
            {b.accessories.map((a) => (
              <p key={a.id}>
                {a.nameUa} × {a.quantity}
              </p>
            ))}
            <strong>
              {t('Вартість оренди з аксесуарами · ', 'Rental including extras · ')}
              {b.amounts.total}
              {t(' грн', ' UAH')}
            </strong>
            {b.cancel && <p>{b.cancel.reason}</p>}
            <BookingActions booking={b} action={action} side={b.myRole} />
            {b.myRole !== 'admin' && (
              <section className="thread">
                <h2>
                  {b.myRole === 'tenant' ? t('Власник', 'Owner') : t('Орендар', 'Renter')} ·{' '}
                  {other.fullName || 'ReBi'}
                </h2>
                {other.phone && (
                  <a className="thread-link" href={'tel:' + other.phone}>
                    {other.phone}
                  </a>
                )}
                {!b.messages?.length && (
                  <p>
                    {t(
                      'Уточніть зручне місце й час зустрічі в особистому листуванні.',
                      'Arrange a meeting time and location here.',
                    )}
                  </p>
                )}
                <div className="thread-log" role="log">
                  {b.messages
                    ?.slice()
                    .reverse()
                    .map((m) => (
                      <div key={m.id} className={m.mine ? 'bubble mine' : 'bubble'}>
                        <p>{m.body}</p>
                        <small>
                          {m.mine ? t('Ви', 'You') : other.fullName} · {formatDateTime(m.sentAt)}
                        </small>
                      </div>
                    ))}
                </div>
                {['pending', 'active'].includes(b.status) && (
                  <form onSubmit={send} className="tools">
                    <input
                      value={draft}
                      maxLength={1500}
                      disabled={sending}
                      onChange={(e) => setDraft(e.target.value)}
                      aria-label={t('Повідомлення', 'Message')}
                      placeholder={t('Напишіть повідомлення…', 'Write a message…')}
                    />
                    <Button disabled={!draft.trim() || sending}>{t('Надіслати', 'Send')}</Button>
                  </form>
                )}
                {sendError && <p role="alert">{sendError}</p>}
              </section>
            )}
            {action.error && <p role="alert">{action.error}</p>}
            <div className="tools">
              <Button variant="secondary" onClick={() => window.print()}>
                {t('Друкувати', 'Print')}
              </Button>
              <Button to={b.myRole === 'landlord' ? '/account?tab=requests' : '/account'}>
                {t('Мій кабінет', 'My account')}
              </Button>
            </div>
          </article>
        )}
      </section>
    </PageLayout>
  )
}
