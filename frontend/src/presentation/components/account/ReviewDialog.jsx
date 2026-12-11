import { useEffect, useState } from 'react'
import Button from '../Button'
import { container } from '../../../di/container'
import { useAuth } from '../../hooks/useAuth'
import { validateReview, MAX_REVIEW_LENGTH } from '../../../domain/reviews/validation'
import './Account.css'

// Модальне вікно «Залишити відгук» (оцінка 1–5 і коментар)
export default function ReviewDialog({ booking, onClose, onCreated }) {
  const { user } = useAuth()
  const [rating, setRating] = useState(0)
  const [text, setText] = useState('')
  const [errors, setErrors] = useState({})
  const [failed, setFailed] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const submit = async () => {
    const found = validateReview({ rating, text })
    if (Object.keys(found).length > 0) {
      setErrors(found)
      return
    }
    setBusy(true)
    setFailed(null)
    try {
      await container.createReview({
        bookingId: booking.id,
        modelName: booking.modelName,
        author: user.name,
        rating,
        text,
      })
      onCreated()
    } catch (err) {
      setFailed(err.fields ? null : 'Не вдалося зберегти відгук. Спробуйте ще раз.')
      if (err.fields) setErrors(err.fields)
      setBusy(false)
    }
  }

  return (
    <div className="dialog__overlay" onClick={onClose}>
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="review-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="review-title">Залишити відгук</h2>
        <p>{booking.modelName}</p>

        <div className="stars-input" role="radiogroup" aria-label="Оцінка">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={rating === n}
              aria-label={`${n} з 5`}
              className={n <= rating ? 'is-on' : ''}
              onClick={() => {
                setRating(n)
                setErrors({ ...errors, rating: undefined })
              }}
            >
              ★
            </button>
          ))}
        </div>
        {errors.rating && <p className="dialog__error">{errors.rating}</p>}

        <label className="dialog__field">
          <span>Коментар (необов’язково)</span>
          <textarea
            rows={4}
            maxLength={MAX_REVIEW_LENGTH}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Як минула оренда?"
          />
        </label>
        {errors.text && <p className="dialog__error">{errors.text}</p>}
        {failed && <p className="dialog__error">{failed}</p>}

        <div className="dialog__actions">
          <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
            Скасувати
          </Button>
          <Button type="button" onClick={submit} disabled={busy}>
            {busy ? 'Зберігаємо…' : 'Надіслати'}
          </Button>
        </div>
      </div>
    </div>
  )
}
