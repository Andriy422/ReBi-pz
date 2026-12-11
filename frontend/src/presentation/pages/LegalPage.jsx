import { Link, useParams } from 'react-router-dom'
import PageLayout from '../components/PageLayout'
import { legalDocuments } from '../content/legalDocuments'
import './ContentPages.css'

export default function LegalPage() {
  const { doc } = useParams()
  const document = legalDocuments[doc]

  return (
    <PageLayout>
      <div className="page">
        <Link to="/" className="back-link">
          ← На головну
        </Link>

        {!document && <h1>Документ не знайдено</h1>}

        {document && (
          <div className="legal">
            <h1>{document.title}</h1>
            <p className="page__note">
              Це структура-заготовка документа. Остаточний текст має підготувати й затвердити юрист.
            </p>
            {document.sections.map(([heading, text], i) => (
              <section key={heading}>
                <h2>
                  {i + 1}. {heading}
                </h2>
                <p>{text}</p>
              </section>
            ))}
          </div>
        )}
      </div>
    </PageLayout>
  )
}
