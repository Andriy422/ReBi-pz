// INFRASTRUCTURE: відгуки: тестові приклади + відгуки, залишені в цьому браузері.
// УВАГА: перед запуском сайту прибрати вигадані приклади й підключити API.
import { createReview } from '../../domain/entities/review'

const KEY = 'rebi.mockReviews'
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const seeded = [
  { id: 1, author: 'Андрій', rating: 5, text: 'Чудовий велосипед, батарея тримала цілий день.', date: '2026-10-05' },
  { id: 2, author: 'Марія', rating: 5, text: 'Швидко видали, усе чисто й справно. Рекомендую туристам.', date: '2026-10-11' },
  { id: 3, author: 'Олег', rating: 4, text: 'Є дрібні зауваження до гальм, але підтримка допомогла.', date: '2026-10-19' },
  { id: 4, author: 'Ірина', rating: 5, text: 'Зручно бронювати онлайн, точка видачі в центрі.', date: '2026-10-27' },
  { id: 5, author: 'Тарас', rating: 5, text: 'Брав мопед на вихідні — все без проблем.', date: '2026-11-03' },
].map(createReview)

function readOwn() {
  try {
    return (JSON.parse(localStorage.getItem(KEY)) ?? []).map(createReview)
  } catch {
    return []
  }
}

export function makeMockReviewRepository() {
  return {
    async findAll() {
      await delay(250)
      return [...readOwn(), ...seeded].sort((a, b) => b.date.localeCompare(a.date))
    },
    async create({ bookingId, modelName, author, rating, text }) {
      await delay(400)
      const saved = createReview({
        id: `own-${Date.now().toString(36)}`,
        author,
        rating,
        text,
        bookingId,
        modelName,
        date: new Date().toISOString().slice(0, 10),
      })
      localStorage.setItem(KEY, JSON.stringify([saved, ...readOwn()]))
      return saved
    },
  }
}
