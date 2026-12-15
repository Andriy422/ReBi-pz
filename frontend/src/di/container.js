// COMPOSITION ROOT: єдине місце, де зв'язуються шари фронтенду.
//
// Режими підключення до бекенда (змінні середовища Vite, див. frontend/.env.example):
//   VITE_API_MODE  = auto | api (за замовчуванням) | mock
//     auto — пробуємо API, а якщо він недоступний чи повернув помилку — беремо тестові дані
//     api  — лише API (помилки видно на сторінці)
//     mock — лише тестові дані
//   VITE_AUTH_MODE = http (за замовчуванням) | mock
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
import { makeBlogRepository } from '../infrastructure/repositories/blogRepository'
import { makeLocalConsentRepository } from '../infrastructure/repositories/localConsentRepository'
import { makeGetAvailableVehicles } from '../application/useCases/getAvailableVehicles'
import { makeGetPopularModels } from '../application/useCases/getPopularModels'
import { makeGetCurrentUser, makeSignInWithGoogle, makeSignOut } from '../application/useCases/auth'
import { makeGetCatalog, makeGetCatalogItem } from '../application/useCases/catalog'
import { makeGetBlogPost, makeGetBlogPosts } from '../application/useCases/content'
import { makeGetCookieConsent, makeSetCookieConsent } from '../application/useCases/preferences'

const apiMode = import.meta.env.DEV ? (import.meta.env.VITE_API_MODE ?? 'api') : 'api'
const demoAuth = import.meta.env.DEV && import.meta.env.VITE_AUTH_MODE === 'mock'

const warnFallback = (name) => (method, error) => {
  if (import.meta.env.DEV)
    console.warn(`[ReBi] ${name}.${method}: API недоступний, беремо тестові дані (${error.message})`)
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

const authRepository = demoAuth ? makeMockAuthRepository() : makeHttpAuthRepository({ http })

// Поки на бекенді немає відповідних маршрутів, ці репозиторії працюють у браузері (demo):
const blogRepository = makeBlogRepository()
const consentRepository = makeLocalConsentRepository()

export const container = {
  demoAuth,
  getAuthConfig: () => http.getJson('/api/auth/config'),
  getAvailableVehicles: makeGetAvailableVehicles({ vehicleRepository }),
  getPopularModels: makeGetPopularModels({ vehicleModelRepository }),
  getCurrentUser: makeGetCurrentUser({ authRepository }),
  signInWithGoogle: makeSignInWithGoogle({ authRepository }),
  signOut: makeSignOut({ authRepository }),
  getCatalog: makeGetCatalog({ catalogRepository }),
  getCatalogItem: makeGetCatalogItem({ catalogRepository }),
  getBlogPosts: makeGetBlogPosts({ blogRepository }),
  getBlogPost: makeGetBlogPost({ blogRepository }),
  getCookieConsent: makeGetCookieConsent({ consentRepository }),
  setCookieConsent: makeSetCookieConsent({ consentRepository }),
}
