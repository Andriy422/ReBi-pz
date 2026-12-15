import { findPickup } from '../../infrastructure/geocode'
import { useEffect, useState, lazy, Suspense } from 'react'
import { useSearchParams } from 'react-router-dom'
import DistrictSelect from '../components/DistrictSelect'
import { t } from '../../language'
import PageLayout from '../components/PageLayout'
import Button from '../components/Button'
import { useAuth } from '../hooks/useAuth'
import { useAuthModal } from '../hooks/useAuthModal'
import { useAction, useApi } from '../hooks/useApi'
import { postJson } from '../../infrastructure/http/httpClient'
import './ListingPage.css'

const PickupMap = lazy(() => import('../components/account/PickupMap'))

function ListingForm({ vehicle: v = {} }) {
  const { user, saveProfile } = useAuth()
  const { openLogin } = useAuthModal()
  const stations = useApi('stations')
  const action = useAction()
  const [point, setPoint] = useState(null)
  const [address, setAddress] = useState('')
  const [hint, setHint] = useState('')
  useEffect(() => {
    if (point || address.trim().length < 4) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      const timeout = setTimeout(() => controller.abort(), 8000)
      try {
        const result = await findPickup(address, controller.signal)
        if (controller.signal.aborted) return
        if (result) setPoint(result)
        else setHint(t('Адресу не знайдено. Уточніть її або натисніть на карту.', 'Address not found. Edit it or click the map.'))
      } catch {
        if (active) setHint(t('Пошук недоступний. Позначте місце на карті.', 'Search unavailable. Click the map to select a point.'))
      } finally {
        clearTimeout(timeout)
      }
    }, 700)
    let active = true
    return () => {
      active = false
      clearTimeout(timer)
      controller.abort()
    }
  }, [address, point])

  function changeAddress(value) {
    setAddress(value)
    setPoint(null)
    setHint(value.trim().length >= 4 ? t('Шукаємо адресу…', 'Searching…') : '')
  }
  const [station, setStation] = useState(String(v.currentStationId || ''))
  const location = stations.data?.find((s) => s.id === Number(station))
  const needsDistrict = location?.ownerId && location.ownerId === user?.id && !location.district
  const [saved, setSaved] = useState(null)
  const [photoError, setPhotoError] = useState(false)
  const [problem, setProblem] = useState('')
  function number(name, label, max, required = true) {
    return (
      <label>
        {label}
        <input name={name} type="number" min="1" max={max} required={required} defaultValue={v[name] ?? ''} />
      </label>
    )
  }
  async function submit(event) {
    event.preventDefault()
    if (!user) {
      openLogin()
      return
    }
    const form = event.currentTarget
    const data = new FormData(form)
    const f = Object.fromEntries(data)
    const photos = data.getAll('photos').filter((file) => file.size)
    setProblem('')
    if (
      photos.length > 10 ||
      photos.some((file) => file.size > 5 * 1024 * 1024) ||
      photos.reduce((sum, file) => sum + file.size, 0) > 11 * 1024 * 1024
    ) {
      return setProblem(
        t('До 10 фото, кожне до 5 МБ, разом до 11 МБ.', 'Up to 10 images, 5 MB each, 11 MB total.'),
      )
    }
    if (station === 'new' && !point)
      return setProblem(t('Позначте місце зустрічі на карті', 'Select a meeting point on the map'))
    await action.run(async () => {
      if (user.role === 'tenant') await saveProfile()
      let currentStationId = Number(station)
      if (needsDistrict) {
        await postJson('/api/landlord/stations/' + currentStationId, { district: f.district })
      }
      if (station === 'new') {
        const created = await postJson('/api/landlord/stations', {
          name: form.elements.district.selectedOptions[0].text,
          address: f.address.trim(),
          district: f.district,
          ...point,
        })
        currentStationId = created.id
      }
      const numbers = (keys) => Object.fromEntries(keys.map((key) => [key, Number(f[key]) || null]))
      const body = {
        brand: f.brand.trim(),
        model: f.model.trim(),
        type: f.type,
        currentStationId,
        descriptionUa: f.descriptionUa.trim(),
        options: {
          ...numbers(['rangeKm', 'maxSpeedKmh', 'maxPayloadKg', 'powerWatts']),
          batteryType: f.batteryType,
        },
        tariffs: { ...numbers(['priceDay', 'priceHour', 'priceWeek', 'priceMonth']) },
      }
      const base = '/api/landlord/vehicles'
      const result = await postJson(v.id ? base + '/' + v.id : base, body)
      const listing = result.vehicle || result
      if (photos.length) {
        const upload = new FormData()
        photos.forEach((photo) => upload.append('photos', photo))
        try {
          const response = await fetch(base + '/' + listing.id + '/photos', {
            method: 'POST',
            body: upload,
            headers: { 'X-ReBi': 'upload' },
          })
          if (!response.ok) setPhotoError(true)
        } catch {
          setPhotoError(true)
        }
      }
      setSaved(listing)
      window.scrollTo(0, 0)
    })
  }
  if (saved)
    return (
      <section className="panel listed">
        <small>ReBi · №{saved.id}</small>
        <h1>
          {saved.brand} {saved.model}
        </h1>
        {!saved.isBlocked &&
        saved.status !== 'maintenance' &&
        ['approved', 'published'].includes(saved.moderationStatus) ? (
          <>
            <p>
              {t(
                'Оголошення опубліковано. Інші користувачі вже можуть бронювати транспорт.',
                'Your vehicle is listed and can now be booked.',
              )}
            </p>
            <Button to={'/catalog/' + saved.id}>{t('Відкрити оголошення', 'View listing')}</Button>
          </>
        ) : (
          <p>{t('Зміни збережено. Оголошення приховано.', 'Saved. This listing is hidden.')}</p>
        )}
        {photoError && (
          <p role="alert">
            {t(
              'Фото не завантажено. Додайте його у «Мій транспорт».',
              'Upload failed. Add photos in My vehicles.',
            )}
          </p>
        )}
        <Button variant="secondary" to="/account?tab=fleet">
          {t('Мій транспорт', 'My vehicles')}
        </Button>
      </section>
    )
  return (
    <div className="listing-layout">
      <h1>{v.id ? t('Редагувати оголошення', 'Edit listing') : t('Нове оголошення', 'New listing')}</h1>
      <form onSubmit={submit} className="stack">
        <section className="panel">
          <h2>{t('Про транспорт', 'Vehicle details')}</h2>
          <label>
            {t('Тип транспорту', 'Vehicle type')}
            <select name="type" defaultValue={v.type}>
              <option value="ebike">{t('Електровелосипед', 'E-bike')}</option>
              <option value="emoped">{t('Електромопед', 'Electric moped')}</option>
            </select>
          </label>
          <div className="fields">
            <label>
              {t('Марка', 'Brand')}
              <input
                name="brand"
                required
                pattern=".*\S.*"
                maxLength={100}
                placeholder="Himo"
                defaultValue={v.brand}
              />
            </label>
            <label>
              {t('Модель', 'Model')}
              <input
                name="model"
                required
                pattern=".*\S.*"
                maxLength={100}
                placeholder="C20"
                defaultValue={v.model}
              />
            </label>
          </div>
          <label>
            {t('Опис', 'Description')}
            <textarea
              name="descriptionUa"
              maxLength={5000}
              defaultValue={v.descriptionUa}
              placeholder={t(
                'Стан, комплектація, особливості передачі…',
                'Condition, accessories, pickup details…',
              )}
            />
          </label>
          <label>
            {t('Фото транспорту · за бажанням', 'Vehicle photos · optional')}
            <input type="file" multiple name="photos" accept="image/png,image/jpeg,image/webp" />
          </label>
          <div className="fields">
            {number('rangeKm', t('Запас ходу, км', 'Range, km'), 500)}
            {number('maxSpeedKmh', t('Швидкість, км/год', 'Speed, km/h'), 120)}
            {number('powerWatts', t('Потужність, Вт', 'Power, W'), 20000)}
            {number('maxPayloadKg', t('Навантаження, кг', 'Max load, kg'), 500)}
            <label>
              {t('Батарея', 'Battery')}
              <select name="batteryType" defaultValue={v.batteryType}>
                <option value="removable">{t('Знімна', 'Removable')}</option>
                <option value="non_removable">{t('Вбудована', 'Fixed')}</option>
              </select>
            </label>
          </div>
        </section>
        <section className="panel">
          <h2>{t('Місце передачі', 'Meeting point')}</h2>
          <label>
            {t('Де забрати транспорт?', 'Where can the renter pick it up?')}
            <select
              required
              value={station}
              onChange={(e) => {
                setStation(e.target.value)
                changeAddress('')
              }}
            >
              <option value="">{t('Оберіть місце', 'Select location')}</option>
              <option value="new">{t('+ Вказати своє місце на карті', '+ Select a new point on the map')}</option>
              {stations.data
                ?.filter((s) => !s.ownerId || s.ownerId === user?.id)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} · {s.address}
                  </option>
                ))}
            </select>
          </label>
          {(station === 'new' || needsDistrict) && (
            <label key={station}>
              {t('Район Львова', 'Lviv district')}
              <DistrictSelect required />
              {needsDistrict && (
                <small>
                  {t(
                    'Район збережеться для всіх оголошень із цією локацією.',
                    'This district applies to all listings at this location.',
                  )}
                </small>
              )}
            </label>
          )}
          {station === 'new' && (
            <>
              <p>
                {t(
                  'Місце зустрічі буде публічним. Введіть адресу у Львові. Щоб уточнити місце, натисніть на карту.',
                  'The meeting point will be public. Enter a Lviv address. Click the map to adjust the pin.',
                )}
              </p>
              <label>
                {t('Адреса', 'Address')}
                <input
                  required
                  name="address"
                  maxLength={255}
                  value={address}
                  placeholder={t('Наприклад, Генерала Чупринки 103', 'Example: Henerala Chuprynky 103')}
                  onChange={(e) => changeAddress(e.target.value)}
                />
              </label>
              <small role="status">{point ? t('Місце позначено ✓', 'Location selected ✓') : hint}</small>
              <Suspense fallback={<p>…</p>}>
                <PickupMap point={point} select={setPoint} />
              </Suspense>
            </>
          )}
        </section>
        <section className="panel">
          <h2>{t('Вартість оренди', 'Rental rates')}</h2>
          <p>{t('Обов’язковий лише тариф за добу.', 'Only the daily rate is required.')}</p>
          <div className="fields">
            {number('priceDay', t('грн за добу', 'UAH per day'), 1000000)}
            {number('priceHour', t('грн за годину', 'UAH per hour'), 1000000, false)}
            {number('priceWeek', t('грн за тиждень', 'UAH per week'), 1000000, false)}
            {number('priceMonth', t('грн за місяць', 'UAH per month'), 1000000, false)}
          </div>
          {user?.role === 'tenant' && (
            <small>
              {t(
                'При публікації ви станете орендодавцем і зможете й надалі орендувати транспорт інших людей.',
                'Publishing enables owner tools. You can still rent from others.',
              )}
            </small>
          )}
          {(problem || action.error) && <p role="alert">{problem || action.error}</p>}
          {!user ? (
            <Button type="button" onClick={openLogin}>
              {t('Увійти для публікації', 'Sign in to publish')}
            </Button>
          ) : (
            <Button type="submit" disabled={action.busy}>
              {action.busy
                ? t('Зберігаємо…', 'Saving…')
                : v.id
                  ? t('Зберегти зміни', 'Save changes')
                  : t('Опублікувати оголошення', 'Publish listing')}
            </Button>
          )}
        </section>
      </form>
    </div>
  )
}

export default function ListingPage() {
  const [params] = useSearchParams()
  const { user, loading } = useAuth()
  const id = params.get('edit')
  const current = useApi(id && user?.role === 'landlord' ? 'landlord/vehicles/' + encodeURIComponent(id) : null)
  return (
    <PageLayout>
      <div className="section">
        {loading || (id && current.loading) ? (
          <p>…</p>
        ) : user?.role === 'admin' ? (
          <Button to="/account?tab=vehicles">{t('Керувати оголошеннями', 'Manage listings')}</Button>
        ) : id && !current.data ? (
          <p role="alert">{t('Оголошення недоступне', 'Listing unavailable')}</p>
        ) : (
          <ListingForm key={id || 'new'} vehicle={current.data || {}} />
        )}
      </div>
    </PageLayout>
  )
}
