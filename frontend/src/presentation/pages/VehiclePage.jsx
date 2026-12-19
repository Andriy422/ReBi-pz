import { useEffect } from 'react'
import { isVehiclePath } from '../../domain/seo'
import NotFoundPage from './NotFoundPage'
import { useSeo } from '../hooks/useSeo'
import { rateLabel } from '../../domain/catalog/rates'
import { t } from '../../language'
import { Link, useParams, useLocation } from 'react-router-dom'
import PageLayout from '../components/PageLayout'
import Button from '../components/Button'
import { useAuth } from '../hooks/useAuth'
import { useCatalog } from '../hooks/useCatalog'
import { formatDateTime } from '../utils/datetime'
import { OwnerReservations } from '../components/account/Reservations'
import Gallery from '../components/vehicle/Gallery'
import SpecsCard from '../components/vehicle/SpecsCard'
import BookingForm from '../components/vehicle/BookingForm'
import { useCatalogItem } from '../hooks/useCatalogItem'
import { vehicleTypeLabel } from '../../domain/entities/vehicle'
import './VehiclePage.css'

export default function VehiclePage() {
  const path = useLocation().pathname.replace(/\/+$/, '')
  return isVehiclePath(path) ? <VehicleDetails /> : <MissingVehicle />
}

function MissingVehicle() {
  useSeo(null)
  return <NotFoundPage />
}

function VehicleDetails() {
  const { user } = useAuth()
  const { search, hash, state } = useLocation()
  const { models } = useCatalog()
  const { id } = useParams()
  const { model, loading, error } = useCatalogItem(id)
  useSeo(model ?? null, loading || Boolean(error))
  useEffect(() => {
    if (model && hash === '#booking') document.getElementById('booking')?.scrollIntoView()
  }, [hash, model])

  return (
    <PageLayout>
      <div className="vehicle">
        <nav className="vehicle__crumbs">
          <Link to="/">ReBi</Link> /{' '}
          <Link to={'/catalog' + search} state={state}>
            {t('Каталог', 'Catalog')}
          </Link>{' '}
          / <span>{model ? model.name : '…'}</span>
        </nav>

        {loading && <p className="vehicle__note">{t('Завантаження…', 'Loading…')}</p>}
        {error && (
          <p className="vehicle__note vehicle__note--error">
            {t('Не вдалося завантажити модель', 'Unable to load vehicle')}
          </p>
        )}

        {!loading && !error && !model && (
          <div className="vehicle__empty">
            <h1>{t('Модель не знайдено', 'Vehicle not found')}</h1>
            <Button to="/catalog">{t('До каталогу', 'Browse vehicles')}</Button>
          </div>
        )}

        {model && (
          <>
            <div className="vehicle__grid">
              <div className="stack">
                <Gallery key={model.id} model={model} />
                {model.description && <p>{model.description}</p>}
                <p>
                  {model.station} · {model.owner || t('Орендодавець', 'Owner')}
                </p>
                {model.busy.length > 0 && (
                  <details>
                    <summary>{t('Зайняті дати', 'Booked dates')}</summary>
                    {model.busy.map(([a, b]) => (
                      <p key={a}>
                        {formatDateTime(a)} — {formatDateTime(b)}
                      </p>
                    ))}
                  </details>
                )}
              </div>

              <div className="vehicle__info">
                <span className="vehicle__type">{vehicleTypeLabel[model.type]}</span>
                <h1>{model.name}</h1>
                <p className="vehicle__price">
                  {t('від ', 'from ')}
                  {rateLabel(model, true)}
                </p>
                {user?.id !== model.ownerId && model.inRental && (
                  <strong>
                    {t(
                      'Зараз в оренді · оберіть наступний вільний час',
                      'Currently on rent · select a later period',
                    )}
                  </strong>
                )}
                <SpecsCard model={model} />
                {!!user && model.ownerId === user.id ? (
                  <div id="booking" className="panel">
                    <strong>{t('Це ваше оголошення', 'This is your listing')}</strong>
                    <OwnerReservations id={model.id} />
                    <Button variant="secondary" to="/account?tab=fleet">
                      {t('Керувати транспортом', 'Manage vehicles')}
                    </Button>
                  </div>
                ) : (
                  <div id="booking">
                    <BookingForm key={model.id} model={model} />
                  </div>
                )}
              </div>
            </div>

            <section className="vehicle__req">
              <h2>{t('Вимоги до водія', 'Rider requirements')}</h2>
              <p>
                {t('Для цієї моделі: вік від ', 'Minimum age for this model ')}
                {model.minAge}
                {t(' років.', ' years.')}
              </p>
              {model.requiresLicense && (
                <p>{t('Для цієї моделі потрібне посвідчення водія.', 'This model requires a driving license.')}</p>
              )}
            </section>
            <section className="panel">
              <h2>{t('Схожі моделі', 'Similar vehicles')}</h2>
              <div className="tools">
                {models
                  .filter((m) => m.id !== model.id && m.type === model.type)
                  .slice(0, 3)
                  .map((m) => (
                    <Link state={state} key={m.id} to={'/catalog/' + m.id + search}>
                      {m.name} · {rateLabel(m)} ↗
                    </Link>
                  ))}
              </div>
            </section>
          </>
        )}
      </div>
    </PageLayout>
  )
}
