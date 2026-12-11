import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../Button'
import { container } from '../../../di/container'
import { useAuth } from '../../hooks/useAuth'
import { useAuthModal } from '../../hooks/useAuthModal'
import { quoteBooking } from '../../../application/useCases/booking'
import { ACCESSORIES } from '../../../domain/booking/pricing'
import { pickupLocations } from '../../../domain/booking/locations'
import { defaultBookingWindow, formatDateTime } from '../../utils/datetime'
import { pluralDays, pluralWeeks } from '../../utils/plural'
import './BookingForm.css'

const toggle = (list, value) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value])

// Тип оренди: погодинно / подобово / тижнями
const MODES = {
  hour: { label: 'Погодинно', unitHours: 1, options: [1, 2, 3, 4, 6, 8, 12], format: (n) => `${n} год` },
  day: { label: 'Подобово', unitHours: 24, options: [1, 2, 3, 4, 5, 6, 7, 10, 14, 21, 29], format: (n) => `${n} ${pluralDays(n)}` },
  week: { label: 'Тижнями', unitHours: 168, options: [1, 2, 3, 4], format: (n) => `${n} ${pluralWeeks(n)}` },
}

export default function BookingForm({ model }) {
  const { user } = useAuth()
  const { openLogin } = useAuthModal()
  const navigate = useNavigate()

  const [mode, setMode] = useState('day')
  const [amount, setAmount] = useState(1)
  const [start, setStart] = useState(() => defaultBookingWindow().start)
  const [pickup, setPickup] = useState(pickupLocations[0])
  const [returnPoint, setReturnPoint] = useState('') // '' = те саме місце
  const [accessories, setAccessories] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const current = MODES[mode]
  const startMs = Date.parse(start)
  const endIso = Number.isNaN(startMs) ? '' : new Date(startMs + amount * current.unitHours * 36e5).toISOString()
  const returnLocation = returnPoint || pickup

  const quote = useMemo(
    () => quoteBooking(model, { start, end: endIso, accessories }),
    [model, start, endIso, accessories],
  )

  const changeMode = (next) => {
    setMode(next)
    setAmount(MODES[next].options[0])
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    // для бронювання потрібен вхід: відкриваємо модальне вікно, форма не втрачається
    if (!user) {
      openLogin()
      return
    }
    if (!quote.valid) return

    setBusy(true)
    setError(null)
    try {
      const booking = await container.createBooking({
        model,
        input: { start, end: endIso, accessories, location: pickup, returnLocation },
      })
      navigate(`/booking/${booking.id}`)
    } catch {
      setError('Не вдалося створити бронювання. Спробуйте ще раз.')
      setBusy(false)
    }
  }

  const unavailable = !model.available

  return (
    <form className="bform" onSubmit={handleSubmit}>
      <h2>Бронювання</h2>

      <div className="bform__modes" role="tablist">
        {Object.entries(MODES).map(([key, m]) => (
          <button key={key} type="button" className={mode === key ? 'is-active' : ''} onClick={() => changeMode(key)}>
            {m.label}
          </button>
        ))}
      </div>

      <label className="bform__field">
        <span>Початок</span>
        <input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} />
      </label>
      <label className="bform__field">
        <span>Тривалість</span>
        <select value={amount} onChange={(e) => setAmount(Number(e.target.value))}>
          {current.options.map((n) => (
            <option key={n} value={n}>
              {current.format(n)}
            </option>
          ))}
        </select>
      </label>
      <div className="bform__field bform__field--static">
        <span>Завершення</span>
        <strong>{endIso ? formatDateTime(endIso) : '—'}</strong>
      </div>

      <label className="bform__field">
        <span>Місце видачі</span>
        <select value={pickup} onChange={(e) => setPickup(e.target.value)}>
          {pickupLocations.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
      </label>
      <label className="bform__field">
        <span>Місце повернення</span>
        <select value={returnPoint} onChange={(e) => setReturnPoint(e.target.value)}>
          <option value="">Те саме, що й видачі</option>
          {pickupLocations.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
      </label>

      <div className="bform__acc">
        {Object.entries(ACCESSORIES).map(([key, a]) => (
          <button
            key={key}
            type="button"
            className={accessories.includes(key) ? 'is-active' : ''}
            onClick={() => setAccessories(toggle(accessories, key))}
            title={`${a.pricePerDay} грн/доба`}
          >
            + {a.label}
          </button>
        ))}
      </div>

      {quote.valid ? (
        <div className="bform__sum">
          <p>
            {quote.billing === 'hourly' ? `${quote.billedHours} год` : `${quote.days} ${pluralDays(quote.days)}`}: оренда{' '}
            {quote.rental}
            {quote.accessoriesTotal > 0 ? ` + аксесуари ${quote.accessoriesTotal}` : ''} + застава {quote.deposit} грн
          </p>
          <strong>{quote.total} грн</strong>
        </div>
      ) : (
        <p className="bform__error">{quote.error}</p>
      )}

      {error && <p className="bform__error">{error}</p>}

      <Button type="submit" disabled={busy || unavailable || !quote.valid}>
        {unavailable ? 'Зараз зайнято' : busy ? 'Бронюємо…' : user ? 'Забронювати та оплатити' : 'Увійти й забронювати'}
      </Button>
      <small className="bform__note">Застава повертається після здачі транспорту. Оплата ще не підключена (демо).</small>
    </form>
  )
}
