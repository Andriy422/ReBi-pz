import { t } from '../../language'
import { Link } from 'react-router-dom'
import PageLayout from '../components/PageLayout'
import { rentalTerms } from '../content/rentalTerms'
import './ContentPages.css'

export default function RentalTermsPage() {
  return (
    <PageLayout>
      <div className="page">
        <h1>{t('Умови оренди', 'Rental terms')}</h1>
        <p className="page__lead">
          {t(
            'Коротко про головні правила. Повні умови — у договорі публічної оферти.',
            'A summary of the main rules. See the rental agreement for the full terms.',
          )}
        </p>

        <dl className="terms">
          {rentalTerms.map(([title, text]) => (
            <div key={title} className="terms__row">
              <dt>{title}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>

        <p>
          <Link to="/legal/offer" className="back-link">
            {t('Читати договір оферти', 'Read the rental agreement')} →
          </Link>
        </p>
      </div>
    </PageLayout>
  )
}
