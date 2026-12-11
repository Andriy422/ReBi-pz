// APPLICATION: сценарії контенту (блог, відгуки).
import { validateReview } from '../../domain/reviews/validation'

export function makeGetBlogPosts({ blogRepository }) {
  return () => blogRepository.findAll()
}
export function makeGetBlogPost({ blogRepository }) {
  return (slug) => blogRepository.findBySlug(slug)
}
export function makeGetReviews({ reviewRepository }) {
  return () => reviewRepository.findAll()
}

export function makeCreateReview({ reviewRepository }) {
  return async function createReview({ bookingId, modelName, author, rating, text }) {
    const errors = validateReview({ rating, text })
    if (Object.keys(errors).length > 0) {
      const error = new Error('Некоректний відгук')
      error.fields = errors
      throw error
    }
    const existing = await reviewRepository.findAll()
    if (existing.some((r) => r.bookingId === bookingId)) throw new Error('Відгук на це бронювання вже залишено')
    return reviewRepository.create({ bookingId, modelName, author, rating, text: text.trim() })
  }
}
