import { t } from '../../../language'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { formatDateTime, toLocalInputValue } from '../../utils/datetime'
import { useApi } from '../../hooks/useApi'

export default function Calendar() {
  const [month, setMonth] = useState(() => toLocalInputValue(new Date()).slice(0, 7))
  const from = new Date(month + '-01T00:00')
  const to = new Date(from)
  to.setMonth(to.getMonth() + 1)
  const { data, error, loading } = useApi(
    'landlord/calendar?' + new URLSearchParams({ from: from.toISOString(), to: to.toISOString() }),
  )
  return (
    <div className="stack">
      <label>
        {t('Місяць ', 'Month ')}
        <input
          type="month"
          value={month}
          onChange={(e) => {
            if (e.target.value) setMonth(e.target.value)
          }}
        />
      </label>
      {loading && <p>{t('Завантаження…', 'Loading…')}</p>}
      {error && <p role="alert">{error.message}</p>}
      {!data?.length && !error && !loading && (
        <p>{t('На цей місяць бронювань немає', 'No bookings this month')}</p>
      )}
      {data?.map((b) => (
        <Link className="panel" key={b.id} to={'/booking/' + b.id}>
          <strong>
            {b.brand} {b.model} · {b.tenantName}
          </strong>
          {formatDateTime(b.startAt)} — {formatDateTime(b.endAt)}
        </Link>
      ))}
    </div>
  )
}
