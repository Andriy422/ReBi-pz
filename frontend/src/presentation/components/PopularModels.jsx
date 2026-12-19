import { rateLabel } from '../../domain/catalog/rates'
import { t } from '../../language'
import Button from './Button'
import { vehicleTypeLabel } from '../../domain/entities/vehicle'
import { useCatalog } from '../hooks/useCatalog'
import VehicleArt from './VehicleArt'
import './PopularModels.css'

function ModelCard({ model, priority }) {
  return (
    <article className="model-card">
      <div className="model-card__photo">
        <VehicleArt priority={priority} model={model} />
      </div>
      <span className="model-card__type">{vehicleTypeLabel[model.type]}</span>
      <h3 className="model-card__name">{model.name}</h3>
      <small>{model.owner || t('Власник','Owner')} · {model.station}</small>
      <p className="model-card__specs">
        {t('Запас ходу ', 'Range ')}
        {model.rangeKm}
        {t(' км · ', ' km · ')}
        {model.maxSpeedKmh}
        {t(' км/год · ', ' km/h · ')}
        {model.powerW}
        {t(' Вт', ' W')}
      </p>
      <div className="model-card__footer">
        <strong>
          {t('від ', 'from ')}
          {rateLabel(model)}
        </strong>
        <Button to={`/catalog/${model.id}`}>{t('Забронювати', 'Book now')}</Button>
      </div>
    </article>
  )
}

export default function PopularModels() {
  const { models: all, loading, error } = useCatalog()
  const models = [...all].sort((a,b)=>b.id-a.id).slice(0,3)

  return (
    <section id="catalog" className="section popular">
      <header className="section__head">
        <h2>{t('Нові оголошення', 'New listings')}</h2>
        <p>{t('Вибери транспорт і надішли заявку власнику', 'Pick a vehicle and contact the owner')}</p>
      </header>

      {loading && <p className="section__note">{t('Завантаження…', 'Loading…')}</p>}
      {error && (
        <p className="section__note section__note--error">
          {t('Не вдалося завантажити моделі', 'Unable to load models')}
        </p>
      )}

      <div className="popular__grid">
        {models.map((m, i) => (
          <ModelCard priority={i === 0} key={m.id} model={m} />
        ))}
      </div>
    </section>
  )
}
