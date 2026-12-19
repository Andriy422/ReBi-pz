import { rateLabel } from '../../../domain/catalog/rates'
import { t } from '../../../language'
import { Link } from 'react-router-dom'
import VehicleArt from '../VehicleArt'
import Button from '../Button'
import { vehicleTypeLabel } from '../../../domain/entities/vehicle'
import { batteryLabels, optionLabels } from '../../../domain/entities/catalogModel'
import './CatalogCard.css'

// view: 'grid' (сітка) | 'list' (список)
export default function CatalogCard({
  model,
  priority,
  view = 'grid',
  query,
  saved,
  favorite,
  comparing,
  toggle,
  disabled,
}) {
  const tags = [batteryLabels[model.batteryType], ...model.options.map((o) => optionLabels[o])]

  return (
    <article className={`ccard ccard--${view}`}>
      <Link to={`/catalog/${model.id}${query ? '?' + query : ''}`} className="ccard__photo">
        <VehicleArt priority={priority} model={model} />
      </Link>

      <div className="ccard__info">
        <span className="ccard__type">{vehicleTypeLabel[model.type]}</span>
        <h3>
          <Link to={`/catalog/${model.id}${query ? '?' + query : ''}`}>{model.name}</Link>
        </h3>
        <p className="ccard__specs">
          {model.rangeKm}
          {t(' км · ', ' km · ')}
          {model.maxSpeedKmh}
          {t(' км/год · ', ' km/h · ')}
          {model.powerW}
          {t(' Вт\n        ', ' W\n        ')}
        </p>
        <small>{model.owner || t('Власник','Owner')} · {model.station}</small>
        <div className="tools">
          <button
            className="save"
            onClick={favorite}
            aria-pressed={!!saved}
            aria-label={
              saved ? t('Прибрати з обраного', 'Remove from favorites') : t('В обране', 'Add to favorites')
            }
          >
            {saved ? '♥' : '♡'}
          </button>
          <label>
            <input type="checkbox" disabled={disabled} checked={comparing} onChange={toggle} />
            {t(' Порівняти', ' Compare')}
          </label>
        </div>
        <ul className="ccard__tags">
          {tags.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </div>

      <div className="ccard__buy">
        <strong>
          {t('від ', 'from ')}
          {rateLabel(model)}
        </strong>
        {!model.available && <small>{model.inRental?t('В оренді','On rent'):t('Заброньовано','Reserved')}</small>}
        <Button to={`/catalog/${model.id}${query ? '?' + query : ''}`}>{t('Забронювати', 'Book now')}</Button>
      </div>
    </article>
  )
}
