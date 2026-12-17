import { rateLabel } from '../../../domain/catalog/rates'
import { t } from '../../../language'
import { useApi, useAction } from '../../hooks/useApi'
import { useCatalog } from '../../hooks/useCatalog'
import Button from '../Button'

export default function Favorites() {
  const action = useAction()
  const favorites = useApi('favorites', action.version)
  const { models, loading, error } = useCatalog()
  const saved = models.filter((m) => favorites.data?.includes(m.id))
  if (error || favorites.error)
    return <p role="alert">{t('Не вдалося завантажити обране', 'Unable to load favorites')}</p>
  if (loading || favorites.loading) return <p>{t('Завантаження…', 'Loading…')}</p>
  return (
    <div className="stack">
      {action.error && <p role="alert">{action.error}</p>}
      {!saved.length && (
        <p>
          {t('Оберіть серце біля моделі, щоб зберегти її тут.', 'Select the heart on a vehicle to save it here.')}
        </p>
      )}
      {saved.map((m) => (
        <article className="panel" key={m.id}>
          <h3>
            {m.name} · {rateLabel(m)}
          </h3>
          <div className="tools">
            <Button to={'/catalog/' + m.id}>{t('Переглянути', 'View')}</Button>
            <Button
              variant="secondary"
              disabled={action.busy}
              onClick={() => action.post('favorites/' + m.id, { selected: false })}
            >
              {t('Прибрати', 'Remove')}
            </Button>
          </div>
        </article>
      ))}
      <Button variant="secondary" to="/catalog">
        {t('До каталогу', 'Browse vehicles')}
      </Button>
    </div>
  )
}
