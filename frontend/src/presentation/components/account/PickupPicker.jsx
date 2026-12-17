import { useEffect, lazy, Suspense, useCallback, useRef, useState } from 'react'
import { t } from '../../../language'
import { findPickup } from '../../../infrastructure/geocode'
import { inLviv, pinAddress, validAddress } from '../../../domain/catalog/pickup'
import Button from '../Button'
import DistrictSelect from '../DistrictSelect'

const PickupMap = lazy(() => import('./PickupMap'))

export default function PickupPicker({ point, setPoint, attempted, address, setAddress, district, setDistrict }) {
  const [hint, setHint] = useState('')
  const request = useRef(0)
  useEffect(() => () => { request.current++ }, [])
  const addressError = address.trim() && !validAddress(address)
  const select = useCallback((coords, clearAddress) => {
    request.current++
    if (!inLviv(coords)) {
      setHint(t('Оберіть точку в межах Львова.', 'Choose a point in Lviv.'))
      setPoint(null)
      return
    }
    setPoint(coords, clearAddress)
    setHint('')
  }, [setPoint])

  function locate() {
    const id = ++request.current
    function failed() {
      if (id === request.current) setHint(t('GPS недоступний. Натисніть на карту.', 'GPS unavailable. Click the map.'))
    }
    if (!navigator.geolocation) return failed()
    setHint(t('Визначаємо місце…', 'Locating…'))
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (id !== request.current) return
      select({ latitude: +coords.latitude.toFixed(6), longitude: +coords.longitude.toFixed(6) }, true)
    }, failed, { timeout: 8000, enableHighAccuracy: true })
  }

  async function search() {
    const id = ++request.current
    setHint(t('Шукаємо…', 'Searching…'))
    const result = await findPickup(address, AbortSignal.timeout(8000)).catch(() => null)
    if (id !== request.current) return
    if (result) select(result)
    else setHint(t('Адресу не знайдено. Позначте місце на карті.', 'Address not found. Select a point on the map.'))
  }

  return (
    <>
      <p>{t('Натисніть на карту або визначте своє місце. Точка буде публічною.',
        'Click the map or use your location. The pin will be public.')}</p>
      <div className="tools">
        <Button type="button" variant="secondary" onClick={locate}>{t('Моя геопозиція', 'My location')}</Button>
        <small role="status">{hint || (point && '✓ ' + pinAddress(point))}</small>
      </div>
      <div tabIndex={-1} data-invalid={!point} aria-invalid={attempted && !point}>
        <Suspense fallback={<p>…</p>}>
          <PickupMap point={point} select={select} />
        </Suspense>
        {attempted && !point && <small role="alert">{t('Позначте місце на карті', 'Select a point on the map')}</small>}
      </div>
      <div className="fields">
        <label>
          {t('Адреса (необов’язково)', 'Address (optional)')}
          <input name="address" autoComplete="off" maxLength={255} value={address}
            data-invalid={!!addressError} aria-invalid={attempted && !!addressError}
            placeholder={t('Генерала Чупринки 103', 'Henerala Chuprynky 103')}
            onChange={(e) => {
              request.current++
              setHint('')
              setAddress(e.target.value)
            }} />
          {addressError && <small role="alert">{t('Вкажіть вулицю й номер будинку', 'Enter a street and house number')}</small>}
        </label>
        <label>
          {t('Район (необов’язково)', 'District (optional)')}
          <DistrictSelect value={district} onChange={(e) => setDistrict(e.target.value)} />
        </label>
      </div>
      {address.trim() && <Button type="button" variant="secondary" disabled={!!addressError} onClick={search}>
        {t('Знайти адресу на карті', 'Find address on map')}
      </Button>}
    </>
  )
}
