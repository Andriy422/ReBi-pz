import { Link, useParams } from 'react-router-dom'
import PageLayout from '../components/PageLayout'
import { t } from '../../language'
import { contactEmail, legalDocuments } from '../content/legalDocuments'
import './ContentPages.css'

export default function LegalPage() {
  const { doc } = useParams()
  const document = Object.hasOwn(legalDocuments, doc) ? legalDocuments[doc] : null

  return (
    <PageLayout>
      <div className="page">
        <Link to="/" className="back-link">
          ← {t('На головну', 'Home')}
        </Link>

        {!document && <h1>{t('Документ не знайдено', 'Document not found')}</h1>}

        {document && (
          <div className="legal">
            <h1>{document.title}</h1>
            <p className="page__note">
              {t('Проєкт для обговорення. Реквізити оператора й остаточні умови ще не затверджено.',
                'Draft for review. Operator details and final terms are pending approval.')}
              {doc === 'privacy' && t(' Строки зберігання історії та умови міжнародної передачі даних уточнюються.',
                ' History retention periods and international transfer arrangements are under review.')}
            </p>
            {document.sections.map(([heading, text], i) => (
              <section key={heading}>
                <h2>
                  {i + 1}. {heading}
                </h2>
                <p>{text}</p>
              </section>
            ))}
            <p>{t('Звернення до ReBi', 'Contact ReBi')} · <a href={'mailto:' + contactEmail}>{contactEmail}</a></p>
            <Link className="back-link" to={doc === 'privacy' ? '/legal/offer' : '/legal/privacy'}>
              {legalDocuments[doc === 'privacy' ? 'offer' : 'privacy'].title}
            </Link>
          </div>
        )}
      </div>
    </PageLayout>
  )
}
