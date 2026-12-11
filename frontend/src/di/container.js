import * as http from '../infrastructure/http/httpClient'
import { makeHttpVehicleRepository } from '../infrastructure/repositories/httpVehicleRepository'
import { makeHttpVehicleModelRepository } from '../infrastructure/repositories/httpVehicleModelRepository'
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

const vehicleRepository = makeHttpVehicleRepository({ http })
const vehicleModelRepository = makeHttpVehicleModelRepository({ http })

// Коли бекенд буде готовий, ці рядки міняються на makeHttp...Repository({ http })
const authRepository = makeMockAuthRepository()
const catalogRepository = makeMockCatalogRepository()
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
