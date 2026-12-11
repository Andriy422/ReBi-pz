import { useState } from 'react'
import Button from '../Button'
import ReviewDialog from './ReviewDialog'
import { container } from '../../../di/container'
import { useAsyncData } from '../../hooks/useAsyncData'
import { useNow } from '../../hooks/useNow'
import { useToast } from '../../hooks/useToast'
import { formatDateTime } from '../../utils/datetime'
import { pluralDays } from '../../utils/plural'
import { downloadReceipt } from '../../utils/receipt'
import { bookingStatusLabels, getBookingPhase, isCurrentBooking } from '../../../domain/booking/status'
import './Account.css'

export default function BookingHistory({ bookings }) {
  const now = useNow(60000)
  const { show } = useToast()
  const [version, setVersion] = useState(0)
  const [reviewFor, setReviewFor] = useState(null)
  const { data: reviews } = useAsyncData(container.getReviews, String(version))

  const past = bookings.filter((b) => !isCurrentBooking(b, now))
  const reviewed = new Set((reviews ?? []).map((r) => r.bookingId))

  if (past.length === 0) {
    return (
      <div className="acc-empty">
        <h2>Історія порожня</h2>
        <p>Завершені та скасовані бронювання зʼявляться тут.</p>
        <Button to="/catalog">До каталогу</Button>
      </div>
    )
  }

  return (
    <>
      <div className="acc-table-wrap">
        <table className="acc-table">
          <thead>
            <tr>
              <th>Дата</th>
              <th>Транспорт</th>
              <th>Тривалість</th>
              <th>Сума</th>
              <th>Статус</th>
              <th>Чек</th>
              <th>Відгук</th>
            </tr>
          </thead>
          <tbody>
            {past.map((b) => {
              const phase = getBookingPhase(b, now)
              return (
                <tr key={b.id}>
                  <td>{formatDateTime(b.start)}</td>
                  <td>{b.modelName}</td>
                  <td>
                    {b.quote.days} {pluralDays(b.quote.days)}
                  </td>
                  <td>{b.quote.total} грн</td>
                  <td>
                    <span className={`acc-badge acc-badge--${phase}`}>{bookingStatusLabels[phase]}</span>
                  </td>
                  <td>
                    <button type="button" className="acc-link" onClick={() => downloadReceipt(b)}>
                      Завантажити
                    </button>
                  </td>
                  <td>
                    {phase !== 'completed' ? (
                      '—'
                    ) : reviewed.has(b.id) ? (
                      'Дякуємо!'
                    ) : (
                      <button type="button" className="acc-link" onClick={() => setReviewFor(b)}>
                        Залишити
                      </button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {reviewFor && (
        <ReviewDialog
          booking={reviewFor}
          onClose={() => setReviewFor(null)}
          onCreated={() => {
            setReviewFor(null)
            setVersion((v) => v + 1)
            show('Дякуємо за відгук!')
          }}
        />
      )}
    </>
  )
}
