import { t } from '../../../language'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import Button from '../Button'
import { useAuth } from '../../hooks/useAuth'
import { useAuthModal } from '../../hooks/useAuthModal'
import { useApi, useAction } from '../../hooks/useApi'
import { useAsyncData } from '../../hooks/useAsyncData'
import { postJson } from '../../../infrastructure/http/httpClient'
import { defaultBookingWindow, formatDateTime, toLocalInputValue } from '../../utils/datetime'
import './BookingForm.css'

export default function BookingForm({ model }) {
  const { user } = useAuth()
  const { openLogin } = useAuthModal()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [start, setStart] = useState(() => params.get('start') || defaultBookingWindow().start)
  const durations = [
    ...(model.pricePerHour ? [1, 2, 3, 4, 6, 8, 12] : []),
    24,
    48,
    72,
    96,
    120,
    144,
    168,
    240,
    336,
    504,
    672,
    720,
  ]
  const requested = Number(params.get('hours'))
  const [hours, setHours] = useState(durations.includes(requested) ? requested : 24)
  const [pickup, setPickup] = useState(model.stationId || params.get('station') || '')
  const [returnPoint, setReturn] = useState('')
  const [extras, setExtras] = useState([])
  const [accepted, setAccepted] = useState(false)
  const stations = useApi('stations')
  const accessories = useApi('accessories')
  const action = useAction()
  const options = (stations.data || []).filter((s) => !s.ownerId || s.ownerId === model.ownerId)
  const startMs = Date.parse(start)
  const end = new Date(startMs + hours * 3600000)
  const input =
    Number.isFinite(end.getTime()) && hours > 0 && hours <= 8784
      ? {
          vehicleId: model.id,
          rentalType: hours < 24 ? 'hourly' : hours >= 720 ? 'long_term' : 'daily',
          startAt: new Date(startMs).toISOString(),
          endAt: end.toISOString(),
          accessories: extras.map((accessoryId) => ({ accessoryId })),
        }
      : null
  const quote = useAsyncData(
    () => (input ? postJson('/api/quote', input) : Promise.resolve(null)),
    JSON.stringify(input),
  )
  async function submit(e) {
    e.preventDefault()
    if (!user) return openLogin()
    if (!input || !quote.data?.available || !accepted || !pickup) return
    const booking = await action.post('bookings', {
      ...input,
      acceptsDriverRequirements: accepted,
      pickupStationId: Number(pickup),
      returnStationId: Number(returnPoint || pickup),
    })
    if (booking) navigate('/booking/' + booking.id)
  }
  const stationOptions = options.map((s) => (
    <option key={s.id} value={s.id}>
      {s.name} · {s.address}
    </option>
  ))
  const unavailable = user?.role === 'admin' || (!!user && user.id === model.ownerId)
  return (
    <form className="bform" onSubmit={submit}>
      <h2>{t('Бронювання', 'Bookings')}</h2>
      <label className="bform__field">
        <span>{t('Початок', 'Pick-up time')}</span>
        <input required type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} />
      </label>
      <Button type="button" variant="secondary" onClick={() => setStart(toLocalInputValue(new Date()))}>
        {t('Почати зараз', 'Start now')}
      </Button>
      <label className="bform__field">
        <span>{t('Тривалість', 'Duration')}</span>
        <select value={hours} onChange={(e) => setHours(Number(e.target.value))}>
          {durations.map((n) => (
            <option key={n} value={n}>
              {n < 24 ? n + t(' год', ' hr') : n / 24 + t(' дн.', ' days')}
            </option>
          ))}
        </select>
      </label>
      {input && (
        <small>
          {t('Повернення · ', 'Return · ')}
          {formatDateTime(end)}
        </small>
      )}
      <label className="bform__field">
        <span>{t('Станція видачі', 'Pick-up station')}</span>
        <select required disabled={!!model.stationId} value={pickup} onChange={(e) => setPickup(e.target.value)}>
          <option value="">{t('Оберіть станцію', 'Choose a station')}</option>
          {stationOptions}
        </select>
      </label>
      <label className="bform__field">
        <span>{t('Станція повернення', 'Return station')}</span>
        <select value={returnPoint} onChange={(e) => setReturn(e.target.value)}>
          <option value="">{t('Там само', 'Same as pick-up')}</option>
          {stationOptions}
        </select>
      </label>
      <div className="bform__acc">
        {accessories.data?.map((a) => (
          <button
            type="button"
            key={a.id}
            aria-pressed={extras.includes(a.id)}
            className={extras.includes(a.id) ? 'is-active' : ''}
            onClick={() =>
              setExtras(extras.includes(a.id) ? extras.filter((id) => id !== a.id) : [...extras, a.id])
            }
          >
            {a.nameUa} · {a.basePrice}
            {t(' грн', ' UAH')}
            {a.priceType === 'per_day' ? t('/день', '/day') : ''}
          </button>
        ))}
      </div>
      {quote.loading ? (
        <p>{t('Перевіряємо доступність…', 'Checking availability…')}</p>
      ) : quote.data?.available ? (
        <div className="bform__sum">
          <p>
            {t('Оренда ', 'Rental ')}
            {quote.data.rentalAmount}
            {t(' грн · аксесуари ', ' UAH · extras ')}
            {quote.data.accessoriesAmount}
            {t(' грн', ' UAH')}
          </p>
          <strong>
            {quote.data.totalAmount}
            {t(' грн', ' UAH')}
          </strong>
        </div>
      ) : (
        <p role="alert">
          {quote.error?.message ||
            (input
              ? t('Цей період зайнято', 'Already booked for this period')
              : t('Вкажіть дату та час', 'Choose a date and time'))}
        </p>
      )}
      {stations.data && !options.some((s) => s.id === Number(pickup)) && (
        <p>{t('Оберіть доступну станцію для цієї моделі', 'Choose a station for this model')}</p>
      )}
      {user && !unavailable && (
        <label>
          <input required type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
          {t(' Мені є ', ' I am at least ')}
          {model.minAge}
          {t(' років', ' years old')}
          {model.requiresLicense ? t(' і я маю посвідчення водія', ' and have a driving license') : ''}
        </label>
      )}
      {(action.error || stations.error) && (
        <p role="alert">{action.error || t('Станції недоступні', 'Stations unavailable')}</p>
      )}
      <Button
        type="submit"
        disabled={
          action.busy || unavailable || !quote.data?.available || !options.some((s) => s.id === Number(pickup))
        }
      >
        {unavailable
          ? t('Бронювання недоступне для цього профілю', 'This account cannot book this vehicle')
          : action.busy
            ? t('Надсилаємо…', 'Sending…')
            : user
              ? t('Надіслати заявку', 'Request booking')
              : t('Увійти й забронювати', 'Sign in to book')}
      </Button>
      <small>
        {t(
          'Орендодавець має підтвердити заявку. Статус можна перевірити в кабінеті.',
          'The owner must confirm your request. Check its status in your account.',
        )}
      </small>
    </form>
  )
}
