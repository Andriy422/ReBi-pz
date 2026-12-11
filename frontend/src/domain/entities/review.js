// DOMAIN: сутність «Відгук».
export function createReview({ id, author, rating, text, date, bookingId = null, modelName = null }) {
  if (rating < 1 || rating > 5) throw new Error('Оцінка має бути від 1 до 5')
  return Object.freeze({ id, author, rating, text, date, bookingId, modelName })
}
