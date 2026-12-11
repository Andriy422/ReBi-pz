// DOMAIN: перевірка відгуку. Повертає обʼєкт помилок (порожній = все гаразд).
export const MAX_REVIEW_LENGTH = 500

export function validateReview({ rating, text }) {
  const errors = {}
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) errors.rating = 'Поставте оцінку від 1 до 5'
  if (text.trim().length > MAX_REVIEW_LENGTH) errors.text = `Не більше ${MAX_REVIEW_LENGTH} символів`
  return errors
}
