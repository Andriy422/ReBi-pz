import { t } from '../../language'
import { Link } from 'react-router-dom'
import VehicleArt from '../components/VehicleArt'
import PageLayout from '../components/PageLayout'
import { container } from '../../di/container'
import { useAsyncData } from '../hooks/useAsyncData'
import './ContentPages.css'

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' })

export default function BlogPage() {
  const { data: posts, loading, error } = useAsyncData(container.getBlogPosts)

  return (
    <PageLayout>
      <div className="page">
        <h1>{t('Блог', 'Blog')}</h1>

        {loading && <p>{t('Завантаження…', 'Loading…')}</p>}
        {error && <p className="page__error">{t('Не вдалося завантажити статті', 'Unable to load articles')}</p>}

        {posts && (
          <div className="posts">
            {posts.map((p) => (
              <article key={p.slug} className="post-card">
                <div className="post-card__cover" aria-hidden="true">
                  <VehicleArt model={{ id: p.slug.length, type: 'bike' }} />
                </div>
                <small>
                  {formatDate(p.date)} · {p.readMinutes}
                  {t(' хв читання', ' min read')}
                </small>
                <h2>
                  <Link to={`/blog/${p.slug}`}>{p.title}</Link>
                </h2>
                <p>{p.excerpt}</p>
                <Link to={`/blog/${p.slug}`} className="post-card__more">
                  {t('Читати →', 'Read →')}
                </Link>
              </article>
            ))}
          </div>
        )}
      </div>
    </PageLayout>
  )
}
