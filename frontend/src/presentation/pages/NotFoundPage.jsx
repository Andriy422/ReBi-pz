import { Link } from 'react-router-dom'
import { t } from '../../language'
import PageLayout from '../components/PageLayout'
import './ComingSoonPage.css'

export default function NotFoundPage() {
  return (
    <PageLayout>
      <section className="soon">
        <h1>{t('Сторінку не знайдено (404)', 'Page not found (404)')}</h1>
        <p>{t('Перевірте адресу або поверніться на головну.', 'Check the address or return to the home page.')}</p>
        <Link to="/" className="soon__link">
          ← {t('На головну', 'Home')}
        </Link>
      </section>
    </PageLayout>
  )
}
