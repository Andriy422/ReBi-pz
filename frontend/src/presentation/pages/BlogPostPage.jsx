import { t } from '../../language'
import { Link, useParams } from 'react-router-dom'
import PageLayout from '../components/PageLayout'
import { container } from '../../di/container'
import { useAsyncData } from '../hooks/useAsyncData'
import './ContentPages.css'

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' })

export default function BlogPostPage() {
  const { slug } = useParams()
  const { data: post, loading, error } = useAsyncData(() => container.getBlogPost(slug), slug)

  return (
    <PageLayout>
      <div className="page">
        <Link to="/blog" className="back-link">
          {t('← До блогу', '← Blog')}
        </Link>

        {loading && <p>{t('Завантаження…', 'Loading…')}</p>}
        {error && <p className="page__error">{t('Не вдалося завантажити статтю', 'Unable to load article')}</p>}
        {!loading && !error && !post && <h1>{t('Статтю не знайдено', 'Article not found')}</h1>}

        {post && (
          <article className="article">
            <h1>{post.title}</h1>
            <span className="article__meta">
              {formatDate(post.date)} · {post.readMinutes}
              {t(' хв читання', ' min read')}
            </span>
            {post.body.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </article>
        )}
      </div>
    </PageLayout>
  )
}
