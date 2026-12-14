// COMPOSITION ROOT: єдине місце, де зв'язуються шари фронтенду.
//
// Режими підключення до бекенда (змінні середовища Vite, див. frontend/.env.example):
//   VITE_API_MODE  = auto (за замовчуванням) | api | mock
//     auto — пробуємо API, а якщо він недоступний чи повернув помилку — беремо тестові дані
//     api  — лише API (помилки видно на сторінці)
//     mock — лише тестові дані
//   VITE_AUTH_MODE = mock (за замовчуванням) | http
//     mock — демо-вхід у браузері;  http — вхід через бекенд (/api/auth/*)
import * as http from '../infrastructure/http/httpClient'
import { makeHttpVehicleRepository } from '../infrastructure/repositories/httpVehicleRepository'
import { makeHttpVehicleModelRepository } from '../infrastructure/repositories/httpVehicleModelRepository'
import { makeHttpCatalogRepository } from '../infrastructure/repositories/httpCatalogRepository'
import { makeHttpAuthRepository } from '../infrastructure/repositories/httpAuthRepository'
import { makePopularFromCatalogRepository } from '../infrastructure/repositories/popularFromCatalogRepository'
import { withFallback } from '../infrastructure/repositories/withFallback'
import { makeMockAuthRepository } from '../infrastructure/repositories/mockAuthRepository'
import { makeMockCatalogRepository } from '../infrastructure/repositories/mockCatalogRepository'
import { makeMockBookingRepository } from '../infrastructure/repositories/mockBookingRepository'
import { makeMockBlogRepository } from '../infrastructure/repositories/mockBlogRepository'
import { makeMockReviewRepository } from '../infrastructure/repositories/mockReviewRepository'
import { makeLocalSettingsRepository } from '../infrastructure/repositories/localSettingsRepository'
import { makeLocalConsentRepository } from '../infrastructure/repositories/localConsentRepository'
import { makeGetAvailableVehicles } from '../application/useCases/getAvailableVehicles'
import { makeGetPopularModels } from '../application/useCases/getPopularModels'
import { makeGetCurrentUser, makeSignInWithGoogle, makeSignOut } from '../application/useCases/auth'
import { makeGetCatalog, makeGetCatalogItem } from '../application/useCases/catalog'
import {
  makeCancelBooking,
  makeCreateBooking,
  makeExtendBooking,
  makeFinishBooking,
  makeGetBooking,
  makeGetMyBookings,
} from '../application/useCases/booking'
import {
  makeCreateReview,
  makeGetBlogPost,
  makeGetBlogPosts,
  makeGetReviews,
} from '../application/useCases/content'
import {
  makeGetCookieConsent,
  makeGetSettings,
  makeSaveSettings,
  makeSetCookieConsent,
} from '../application/useCases/preferences'

const apiMode = import.meta.env.VITE_API_MODE ?? 'auto'
const authMode = import.meta.env.VITE_AUTH_MODE ?? 'mock'

const warnFallback = (name) => (method, error) => {
  if (import.meta.env.DEV) console.warn(`[ReBi] ${name}.${method}: API недоступний, беремо тестові дані (${error.message})`)
}

// api-репозиторій + тестовий запасний варіант, залежно від режиму
function pick(name, apiRepository, mockRepository) {
  if (apiMode === 'api') return apiRepository
  if (apiMode === 'mock') return mockRepository
  return withFallback(apiRepository, mockRepository, { onFallback: warnFallback(name) })
}

const mockCatalogRepository = makeMockCatalogRepository()
const catalogRepository = pick('catalog', makeHttpCatalogRepository({ http }), mockCatalogRepository)

const vehicleModelRepository = pick(
  'popularModels',
  makeHttpVehicleModelRepository({ http }),
  makePopularFromCatalogRepository({ catalogRepository: mockCatalogRepository }),
)

const vehicleRepository = makeHttpVehicleRepository({ http })

const authRepository = authMode === 'http' ? makeHttpAuthRepository({ http }) : makeMockAuthRepository()

// Поки на бекенді немає відповідних маршрутів, ці репозиторії працюють у браузері (demo):
const bookingRepository = makeMockBookingRepository()
const blogRepository = makeMockBlogRepository()
const reviewRepository = makeMockReviewRepository()
const settingsRepository = makeLocalSettingsRepository()
const consentRepository = makeLocalConsentRepository()

export const container = {
  getAvailableVehicles: makeGetAvailableVehicles({ vehicleRepository }),
  getPopularModels: makeGetPopularModels({ vehicleModelRepository }),
  getCurrentUser: makeGetCurrentUser({ authRepository }),
  signInWithGoogle: makeSignInWithGoogle({ authRepository }),
  signOut: makeSignOut({ authRepository }),
  getCatalog: makeGetCatalog({ catalogRepository }),
  getCatalogItem: makeGetCatalogItem({ catalogRepository }),
  createBooking: makeCreateBooking({ bookingRepository }),
  getBooking: makeGetBooking({ bookingRepository }),
  getMyBookings: makeGetMyBookings({ bookingRepository }),
  cancelBooking: makeCancelBooking({ bookingRepository }),
  extendBooking: makeExtendBooking({ bookingRepository }),
  finishBooking: makeFinishBooking({ bookingRepository }),
  getBlogPosts: makeGetBlogPosts({ blogRepository }),
  getBlogPost: makeGetBlogPost({ blogRepository }),
  getReviews: makeGetReviews({ reviewRepository }),
  createReview: makeCreateReview({ reviewRepository }),
  getSettings: makeGetSettings({ settingsRepository }),
  saveSettings: makeSaveSettings({ settingsRepository }),
  getCookieConsent: makeGetCookieConsent({ consentRepository }),
  setCookieConsent: makeSetCookieConsent({ consentRepository }),
}
