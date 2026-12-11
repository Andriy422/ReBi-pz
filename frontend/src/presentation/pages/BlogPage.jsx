import { Link } from 'react-router-dom'
import PageLayout from '../components/PageLayout'
import { container } from '../../di/container'
import { useAsyncData } from '../hooks/useAsyncData'
import './ContentPages.css'

const formatDate = (iso) => new Date(iso).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' })

export default function BlogPage() {
  const { data: posts, loading, error } = useAsyncData(container.getBlogPosts)

  return (
    <PageLayout>
      <div className="page">
        <h1>Блог</h1>

        {loading && <p>Завантаження…</p>}
        {error && <p className="page__error">Не вдалося завантажити статті</p>}

        {posts && (
          <div className="posts">
            {posts.map((p) => (
              <article key={p.slug} className="post-card">
                <div className="post-card__cover">обкладинка</div>
                <small>
                  {formatDate(p.date)} · {p.readMinutes} хв читання
                </small>
                <h2>
                  <Link to={`/blog/${p.slug}`}>{p.title}</Link>
                </h2>
                <p>{p.excerpt}</p>
                <Link to={`/blog/${p.slug}`} className="post-card__more">
                  Читати →
                </Link>
              </article>
            ))}
          </div>
        )}
      </div>
    </PageLayout>
  )
}
