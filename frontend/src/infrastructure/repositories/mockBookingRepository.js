// INFRASTRUCTURE: ТИМЧАСОВЕ сховище бронювань у браузері (localStorage).
// Коли бекенд матиме API бронювань, створюється httpBookingRepository
// з тими ж методами create / findById / findAll / update, і міняється один рядок у di/container.js.
import { createBooking } from '../../domain/entities/booking'

const KEY = 'rebi.mockBookings'
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) ?? []
  } catch {
    return []
  }
}
const write = (list) => localStorage.setItem(KEY, JSON.stringify(list))

export function makeMockBookingRepository() {
  return {
    async create(booking) {
      await delay(500)
      const saved = createBooking({ ...booking, id: Date.now().toString(36) })
      write([saved, ...read()])
      return saved
    },
    async findById(id) {
      await delay(150)
      return read().find((b) => b.id === id) ?? null
    },
    async findAll() {
      await delay(150)
      return read()
    },
    async update(id, patch) {
      await delay(300)
      const list = read()
      const index = list.findIndex((b) => b.id === id)
      if (index === -1) throw new Error('Бронювання не знайдено')
      list[index] = { ...list[index], ...patch }
      write(list)
      return list[index]
    },
  }
}
