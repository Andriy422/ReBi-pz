import { listingKey, removeDraft } from '../../infrastructure/listingDraft'
import { useListingDraft } from '../hooks/useListingDraft'
import { rates } from '../../domain/catalog/rates'
import { validAddress, pinAddress } from '../../domain/catalog/pickup'
import PickupPicker from '../components/account/PickupPicker'
import { useCallback, useState } from 'react'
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

function Required({ children }) {
  return <span>{children} <b className="required" aria-hidden="true">*</b></span>
}

function ListingForm({ vehicle, draftKey, reset }) {
  const { user, saveProfile } = useAuth()
  const { openLogin } = useAuthModal()
  const stations = useApi('stations')
  const action = useAction()
  const { initial, save, change, photoInput, failed, restoring, saving } = useListingDraft(draftKey)
  const v = { ...vehicle, ...initial.fields }
  const [point, setPoint] = useState(initial.point ?? null)
  const [address, setAddress] = useState(v.address ?? '')
  const [district, setDistrict] = useState(v.district ?? '')
  const updatePoint = useCallback((next, clearAddress = false) => {
    setPoint(next)
    if (clearAddress) setAddress('')
    save({ point: next, ...(clearAddress && { fields: { address: '' } }) })
  }, [save])
  const [station, setStation] = useState(initial.station ?? String(v.currentStationId || 'new'))
  const [attempted, setAttempted] = useState(false)
  const [selected, setSelected] = useState(() => initial.selected ?? rates.filter(([unit]) => v['price' + unit]).map(([unit]) => unit))
  const location = stations.data?.find((s) => s.id === Number(station))
  const needsDistrict = location?.ownerId && location.ownerId === user?.id && !location.district
  const [saved, setSaved] = useState(null)
  const [photoError, setPhotoError] = useState(false)
  const [problem, setProblem] = useState('')
  function number(name, label, max) {
    return (
      <label>
        <Required>{label}</Required>
        <input name={name} type="number" min="1" max={max} placeholder=" " required defaultValue={v[name] ?? ''} />
      </label>
    )
  }
  async function submit(event) {
    event.preventDefault()
    if (!user) {
      openLogin()
      return
    }
    if (restoring || saving) return
    const form = event.currentTarget
    const data = new FormData(form)
    const f = Object.fromEntries(data)
    const photos = data.getAll('photos').filter((file) => file.size)
    setProblem('')
    setAttempted(true)
    const first = form.querySelector(':invalid, [data-invalid="true"]')
    if (first) {
      first.focus({ preventScroll: true })
      first.scrollIntoView({ block: 'center' })
      return
    }
    if (
      photos.length > 10 ||
      photos.some((file) => file.size > 5 * 1024 * 1024) ||
      photos.reduce((sum, file) => sum + file.size, 0) > 11 * 1024 * 1024
    ) {
      return setProblem(
        t('До 10 фото, кожне до 5 МБ, разом до 11 МБ.', 'Up to 10 images, 5 MB each, 11 MB total.'),
      )
    }
    await action.run(async () => {
      const signal = AbortSignal.timeout(60000)
      if (user.role === 'tenant') await saveProfile(undefined, signal)
      let currentStationId = Number(station)
      if (needsDistrict && f.district) {
        await postJson('/api/landlord/stations/' + currentStationId, { district: f.district }, signal)
      }
      if (station === 'new') {
        const created = await postJson('/api/landlord/stations', {
          name: f.district ? form.elements.district.selectedOptions[0].text : t('Львів', 'Lviv'),
          address: f.address.trim() || undefined,
          district: f.district || undefined,
          ...point,
        }, signal)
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
      const result = await postJson(v.id ? base + '/' + v.id : base, body, signal)
      const listing = result.vehicle || result
      setSaved(listing)
      window.scrollTo(0, 0)
      removeDraft(draftKey)
      if (photos.length) {
        const upload = new FormData()
        photos.forEach((photo) => upload.append('photos', photo))
        try {
          const response = await fetch(base + '/' + listing.id + '/photos', {
            method: 'POST',
            body: upload,
            signal: AbortSignal.timeout(120000),
            headers: { 'X-ReBi': 'upload' },
          })
          if (!response.ok) setPhotoError(true)
        } catch {
          setPhotoError(true)
        }
      }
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
        {action.busy && <p role="status">{t('Завантажуємо фото…', 'Uploading photos…')}</p>}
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
      {Object.keys(initial).length > 0 ? (
        <div className="tools">
          <small>{t('Чернетку відновлено', 'Draft restored')}</small>
          <Button type="button" variant="secondary" disabled={action.busy} onClick={reset}>
            {t('Скинути чернетку', 'Discard draft')}
          </Button>
        </div>
      ) : null}
      {failed && <p role="alert">{t('Не вдалося зберегти або відновити всі дані. Перевірте поля й фото.',
        'Some changes could not be saved or restored. Check the fields and photos.')}</p>}
      <form noValidate onChange={change} onSubmit={submit} className={attempted ? 'stack attempted' : 'stack'}>
        <small><b className="required">*</b> {t('Обов’язкові поля', 'Required fields')}</small>
        <section className="panel">
          <h2>{t('Про транспорт', 'Vehicle details')}</h2>
          <label>
            <Required>{t('Тип транспорту', 'Vehicle type')}</Required>
            <select required name="type" defaultValue={v.type}>
              <option value="ebike">{t('Електровелосипед', 'E-bike')}</option>
              <option value="emoped">{t('Електромопед', 'Electric moped')}</option>
            </select>
          </label>
          <div className="fields">
            <label>
              <Required>{t('Марка', 'Brand')}</Required>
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
              <Required>{t('Модель', 'Model')}</Required>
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
            <input ref={photoInput} disabled={restoring || saving} type="file" multiple name="photos" accept="image/png,image/jpeg,image/webp" />
            {(restoring || saving) && (
              <small role="status">
                {restoring ? t('Відновлюємо фото…', 'Restoring photos…') : t('Зберігаємо фото…', 'Saving photos…')}
              </small>
            )}
          </label>
          <div className="fields">
            {number('rangeKm', t('Запас ходу, км', 'Range, km'), 500)}
            {number('maxSpeedKmh', t('Швидкість, км/год', 'Speed, km/h'), 120)}
            {number('powerWatts', t('Потужність, Вт', 'Power, W'), 20000)}
            {number('maxPayloadKg', t('Навантаження, кг', 'Max load, kg'), 500)}
            <label>
              <Required>{t('Батарея', 'Battery')}</Required>
              <select required name="batteryType" defaultValue={v.batteryType}>
                <option value="removable">{t('Знімна', 'Removable')}</option>
                <option value="non_removable">{t('Вбудована', 'Fixed')}</option>
              </select>
            </label>
          </div>
        </section>
        <section className="panel">
          <h2>{t('Місце передачі', 'Meeting point')}</h2>
          <label>
            <Required>{t('Де забрати транспорт?', 'Where can the renter pick it up?')}</Required>
            <select
              required
              value={station}
              onChange={(e) => {
                setStation(e.target.value)
                setPoint(null)
                setAddress('')
                setDistrict('')
                save({ station: e.target.value, point: null, fields: { address: '', district: '' } })
              }}
            >
              <option value="new">{t('+ Вказати своє місце на карті', '+ Select a new point on the map')}</option>
              {stations.data
                ?.filter((s) => (!s.ownerId || s.ownerId === user?.id) &&
                  (validAddress(s.address) || s.address === pinAddress(s) || s.id === v.currentStationId))
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} · {s.address}
                  </option>
                ))}
            </select>
          </label>
          {needsDistrict && (
            <label>
              {t('Район Львова (необов’язково)', 'Lviv district (optional)')}
              <DistrictSelect value={district} onChange={(e) => setDistrict(e.target.value)} />
            </label>
          )}
          {station === 'new' && <PickupPicker point={point} setPoint={updatePoint} attempted={attempted}
            address={address} setAddress={setAddress} district={district} setDistrict={setDistrict} />}
        </section>
        <section className="panel">
          <h2>{t('Вартість оренди', 'Rental rates')}</h2>
          <details className="rate-picker">
            <summary data-invalid={!selected.length} aria-invalid={attempted && !selected.length}>
              <Required>{t('Оберіть один або кілька тарифів', 'Choose one or more rates')}</Required>
              {selected.length > 0 && ' · ' + selected.length}
            </summary>
            {rates.map(([unit, title]) => (
              <label key={unit}>
                <input type="checkbox" checked={selected.includes(unit)}
                  onChange={(e) => {
                    const next = e.target.checked ? [...selected, unit] : selected.filter((item) => item !== unit)
                    setSelected(next)
                    save({ selected: next })
                  }} />
                {title}
              </label>
            ))}
          </details>
          {attempted && !selected.length && <small role="alert">{t('Оберіть хоча б один тариф', 'Select at least one rate')}</small>}
          <div className="fields">
            {rates.map(([unit, , label]) => (
              <div hidden={!selected.includes(unit)} key={unit}>
                <label>
                  <Required>{label}</Required>
                  <input type="number" name={'price' + unit} min="0.01" step="0.01" max="1000000"
                    disabled={!selected.includes(unit)} placeholder=" " required defaultValue={v['price' + unit] ?? ''} />
                </label>
              </div>
            ))}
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
            <Button type="submit" disabled={action.busy || restoring || saving}>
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
  const draftKey = listingKey(user?.id, id)
  const [version, setVersion] = useState(0)
  function reset() {
    removeDraft(draftKey)
    setVersion((n) => n + 1)
  }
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
          <ListingForm key={draftKey + ':' + version} draftKey={draftKey} reset={reset} vehicle={current.data || {}} />
        )}
      </div>
    </PageLayout>
  )
}
