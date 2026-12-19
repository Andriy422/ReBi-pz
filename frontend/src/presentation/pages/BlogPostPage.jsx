import { articleBlocks } from '../../domain/seo'
import { useSeo } from '../hooks/useSeo'
import { t } from '../../language'
import { Link, useParams } from 'react-router-dom'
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

export default function BlogPostPage() {
  const { slug } = useParams()
  const { data: post, loading, error } = useAsyncData(() => container.getBlogPost(slug), slug)

  useSeo(post ?? null, loading || Boolean(error))
  const blocks = post ? articleBlocks(post.body) : []
  const firstImage = blocks.findIndex((block) => block.tag === 'img')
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
              {post.date && formatDate(post.date) + ' · '} {post.readMinutes}
              {t(' хв читання', ' min read')}
            </span>
            <p>{post.excerpt}</p>
            {blocks.map(({ tag: Tag, url, text, items }, i) => {
              if (Tag === 'img')
                return <img key={i} src={url} alt={text} loading={i === firstImage ? 'eager' : 'lazy'} />
              if (Tag === 'a')
                return (
                  <Link key={i} to={url}>
                    {text}
                  </Link>
                )
              if (Tag === 'ul')
                return (
                  <ul key={i}>
                    {items.map((line, j) => (
                      <li key={j}>{line}</li>
                    ))}
                  </ul>
                )
              return <Tag key={i}>{text}</Tag>
            })}
          </article>
        )}
      </div>
    </PageLayout>
  )
}
