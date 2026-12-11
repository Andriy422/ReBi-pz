import { Link } from 'react-router-dom'
import PageLayout from '../components/PageLayout'
import { rentalTerms } from '../content/rentalTerms'
import './ContentPages.css'

export default function RentalTermsPage() {
  return (
    <PageLayout>
      <div className="page">
        <h1>Умови оренди</h1>
        <p className="page__lead">Коротко про головні правила. Повні умови — у договорі публічної оферти.</p>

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
            Читати договір оферти →
          </Link>
        </p>
      </div>
    </PageLayout>
  )
}
