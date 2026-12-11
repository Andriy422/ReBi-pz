import { container } from '../../../di/container'
import { useAsyncData } from '../../hooks/useAsyncData'
import { averageRating } from '../../../domain/reviews/stats'
import './HomeSections.css'

const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n)

export default function ReviewsSection() {
  const { data: reviews, loading, error } = useAsyncData(container.getReviews)

  if (error) return null // відгуки не критичні для сторінки

  return (
    <section id="reviews" className="section">
      <header className="section__head">
        <h2>Відгуки клієнтів</h2>
      </header>

      {loading && <p className="section__note">Завантаження…</p>}

      {reviews && (
        <>
          <div className="hs-rating">
            <strong>{averageRating(reviews).toFixed(1)}</strong>
            <div>
              <span className="hs-stars">{stars(Math.round(averageRating(reviews)))}</span>
              <small>на основі {reviews.length} відгуків</small>
            </div>
          </div>

          <div className="hs-grid">
            {reviews.slice(0, 3).map((r) => (
              <article key={r.id} className="hs-card">
                <span className="hs-stars">{stars(r.rating)}</span>
                <p>{r.text}</p>
                <small>{r.author}</small>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
