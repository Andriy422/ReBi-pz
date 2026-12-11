import { Link, useParams } from 'react-router-dom'
import PageLayout from '../components/PageLayout'
import { container } from '../../di/container'
import { useAsyncData } from '../hooks/useAsyncData'
import './ContentPages.css'

const formatDate = (iso) => new Date(iso).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' })

export default function BlogPostPage() {
  const { slug } = useParams()
  const { data: post, loading, error } = useAsyncData(() => container.getBlogPost(slug), slug)

  return (
    <PageLayout>
      <div className="page">
        <Link to="/blog" className="back-link">
          ← До блогу
        </Link>

        {loading && <p>Завантаження…</p>}
        {error && <p className="page__error">Не вдалося завантажити статтю</p>}
        {!loading && !error && !post && <h1>Статтю не знайдено</h1>}

        {post && (
          <article className="article">
            <h1>{post.title}</h1>
            <span className="article__meta">
              {formatDate(post.date)} · {post.readMinutes} хв читання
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
