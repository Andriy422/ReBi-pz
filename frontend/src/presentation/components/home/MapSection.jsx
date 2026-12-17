import { publicPickups } from '../../../domain/catalog/pickup'
import { t } from '../../../language'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useApi } from '../../hooks/useApi'
import { useCatalog } from '../../hooks/useCatalog'
import './MapSection.css'

export default function MapSection() {
  const root = useRef(null)
  const map = useRef(null)
  const [message, setMessage] = useState('')
  const stations = useApi('stations')
  const { models, loading, error } = useCatalog()
  const data = useMemo(() => stations.data && publicPickups(stations.data, models), [stations.data, models])
  useEffect(() => {
    if (!data?.length) return
    const view = L.map(root.current, { scrollWheelZoom: false })
    map.current = view
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(view)
    const coords = data.map((s) => [Number(s.latitude), Number(s.longitude)])
    view.fitBounds(coords, { maxZoom: 15, padding: [32, 32] })
    data.forEach((s, i) => {
      const link = document.createElement('a')
      link.href = '/catalog?station=' + s.ids.join(',')
      link.textContent = s.name + t(' · переглянути транспорт →', ' · view vehicles →')
      L.circleMarker(coords[i], { radius: 11, color: '#fff', fillColor: '#ff6b1a', fillOpacity: 1 })
        .addTo(view)
        .bindPopup(link)
    })
    return () => {
      view.remove()
      map.current = null
    }
  }, [data])
  function locate() {
    if (!navigator.geolocation) return setMessage(t('Геолокація недоступна', 'Location unavailable'))
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (!map.current) return
        const point = L.latLng(coords.latitude, coords.longitude)
        const near = [...data].sort(
          (a, b) => point.distanceTo([a.latitude, a.longitude]) - point.distanceTo([b.latitude, b.longitude]),
        )[0]
        map.current.fitBounds([point, [near.latitude, near.longitude]], { padding: [28, 28], maxZoom: 16 })
        setMessage(t('Найближча локація · ', 'Nearest location · ') + near.name)
      },
      () =>
        setMessage(
          t(
            'Не вдалося визначити ваше місце. Виберіть локацію зі списку.',
            'We could not find your location. Choose a location from the list.',
          ),
        ),
    )
  }
  return (
    <section id="map" className="section map-section">
      <header className="section__head">
        <h2>{t('Де забрати транспорт', 'Pick-up locations')}</h2>
        <p>{t('Оберіть локацію у Львові', 'Choose a location in Lviv')}</p>
      </header>
      {error || stations.error || !data?.length ? (
        <p>{loading || stations.loading ? t('Завантаження…', 'Loading…') : t('Немає доступних локацій', 'No locations available')}</p>
      ) : (
        <>
          <div ref={root} className="station-map" aria-label={t('Карта локацій', 'Location map')} />
          <div className="tools">
            <button className="btn btn--secondary" onClick={locate}>
              {t('Знайти найближчу', 'Find nearest location')}
            </button>
            <span role="status">{message}</span>
          </div>
          {data.map((s) => (
            <div className="panel" key={s.id}>
              <h3>
                {s.name} · {s.address}
              </h3>
              <div className="tools">
                <Link className="btn btn--primary" to={'/catalog?station=' + s.ids.join(',')}>
                  {t('Доступно · ', 'Available · ')}
                  {s.count}
                </Link>
                <a
                  target="_blank"
                  rel="noreferrer"
                  href={'https://www.google.com/maps/dir/?api=1&destination=' + s.latitude + ',' + s.longitude}
                >
                  {t('Маршрут ↗', 'Directions ↗')}
                </a>
              </div>
            </div>
          ))}
        </>
      )}
    </section>
  )
}
