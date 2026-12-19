import { articleBlocks } from '../../domain/seo'
import { t } from '../../language'
import { Link } from 'react-router-dom'
import VehicleArt from '../components/VehicleArt'
import PageLayout from '../components/PageLayout'
import { container } from '../../di/container'
import { useAsyncData } from '../hooks/useAsyncData'
import './ContentPages.css'

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString(t('uk-UA', 'en-GB'), {
    timeZone: 'Europe/Kyiv',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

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
            {posts.map((p, i) => {
              const cover = articleBlocks(p.body).find((b) => b.tag === 'img')
              return (
                <article key={p.slug} className="post-card">
                  <div className="post-card__cover" aria-hidden="true">
                    <VehicleArt
                      priority={i === 0}
                      model={{
                        id: p.slug.length,
                        type: 'bike',
                        name: cover?.text,
                        photos: cover ? [cover.url] : [],
                      }}
                    />
                  </div>
                  <small>
                    {p.date && formatDate(p.date) + ' · '} {p.readMinutes}
                    {t(' хв читання', ' min read')}
                  </small>
                  <h2>
                    <Link to={`/blog/${encodeURIComponent(p.slug)}`}>{p.title}</Link>
                  </h2>
                  <p>{p.excerpt}</p>
                  <Link to={`/blog/${encodeURIComponent(p.slug)}`} className="post-card__more">
                    {t('Читати →', 'Read →')}
                  </Link>
                </article>
              )
            })}
          </div>
        )}
      </div>
    </PageLayout>
  )
}
