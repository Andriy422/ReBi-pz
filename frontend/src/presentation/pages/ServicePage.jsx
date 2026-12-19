import { Link } from 'react-router-dom'
import { t } from '../../language'
import { matchesService } from '../../domain/services'
import { rateLabel } from '../../domain/catalog/rates'
import { useCatalog } from '../hooks/useCatalog'
import PageLayout from '../components/PageLayout'
import Button from '../components/Button'
import VehicleArt from '../components/VehicleArt'
import './ContentPages.css'

export default function ServicePage({ service }) {
  const { models, loading, error } = useCatalog()
  const matches = models
    .filter((m) => matchesService(service, m))
    .sort((a, b) => b.id - a.id)
    .slice(0, 6)
  return (
    <PageLayout>
      <div className="page service">
        <nav>
          <Link to="/">ReBi</Link> / <Link to="/catalog">{t('Каталог', 'Catalog')}</Link>
        </nav>
        <h1>{t(...service.title)}</h1>
        <p className="page__lead">{t(...service.intro)}</p>
        {service.owner && (
          <div>
            <Button to="/list">{t('Додати оголошення', 'List a vehicle')}</Button>
          </div>
        )}
        <h2>{t('Оголошення та тарифи', 'Listings and rates')}</h2>
        {loading && <p className="service__loading">{t('Завантаження…', 'Loading…')}</p>}
        {error && <p>{t('Не вдалося завантажити каталог', 'Unable to load catalog')}</p>}
        {!loading && !error && !matches.length && (
          <p>{t('Зараз немає відповідних оголошень.', 'No matching listings right now.')}</p>
        )}
        <div className="posts">
          {matches.map((model, i) => (
            <article className="post-card" key={model.id}>
              <div className="post-card__cover">
                <VehicleArt model={model} priority={i === 0} />
              </div>
              <h3>{model.name}</h3>
              <p>{rateLabel(model, true)}</p>
              <Button to={'/catalog/' + model.id + '#booking'}>
                {t('До бронювання', 'View booking options')}
              </Button>
            </article>
          ))}
        </div>
        <Link className="back-link" to={service.type ? '/catalog?type=' + service.type : '/catalog'}>
          {t('Переглянути каталог', 'Browse catalog')} →
        </Link>
        <h2>{t('Питання та відповіді', 'Frequently asked questions')}</h2>
        <dl className="terms">
          {service.faq.map(([q, en, a, answer]) => (
            <div key={q} className="terms__row">
              <dt>{t(q, en)}</dt>
              <dd>{t(a, answer)}</dd>
            </div>
          ))}
        </dl>
        <Link to="/rental-terms" className="back-link">
          {t('Умови оренди', 'Rental terms')}
        </Link>
      </div>
    </PageLayout>
  )
}
