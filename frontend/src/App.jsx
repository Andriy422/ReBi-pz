import { lazy, Suspense } from 'react'
import { RouteSeo } from './presentation/hooks/useSeo'
import { services } from './domain/services'
import ServicePage from './presentation/pages/ServicePage'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider } from './presentation/context/AuthProvider'
import { ToastProvider } from './presentation/context/ToastProvider'
import { AuthModalProvider } from './presentation/context/AuthModalProvider'
import ScrollToHash from './presentation/components/ScrollToHash'
import CookieBanner from './presentation/components/CookieBanner'
import ProtectedRoute from './presentation/components/ProtectedRoute'
import HomePage from './presentation/pages/HomePage'
import CatalogPage from './presentation/pages/CatalogPage'

import BlogPage from './presentation/pages/BlogPage'
import BlogPostPage from './presentation/pages/BlogPostPage'
import RentalTermsPage from './presentation/pages/RentalTermsPage'
import NotFoundPage from './presentation/pages/NotFoundPage'

const ListingPage = lazy(() => import('./presentation/pages/ListingPage'))
const VehiclePage = lazy(() => import('./presentation/pages/VehiclePage'))
const LoginPage = lazy(() => import('./presentation/pages/LoginPage'))
const AccountPage = lazy(() => import('./presentation/pages/AccountPage'))
const BookingSuccessPage = lazy(() => import('./presentation/pages/BookingSuccessPage'))
const LegalPage = lazy(() => import('./presentation/pages/LegalPage'))

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <AuthModalProvider>
            <ScrollToHash />
            <CookieBanner />
            <RouteSeo />
            <Suspense fallback={<main className="page" aria-busy="true" />}>
              <Routes>
                {services.map((s) => (
                  <Route key={s.path} path={s.path} element={<ServicePage service={s} />} />
                ))}
                <Route path="/" element={<HomePage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/list" element={<ListingPage />} />
                <Route path="/catalog" element={<CatalogPage />} />
                <Route path="/catalog/:id" element={<VehiclePage />} />
                <Route
                  path="/booking/:id"
                  element={
                    <ProtectedRoute>
                      <BookingSuccessPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/account"
                  element={
                    <ProtectedRoute>
                      <AccountPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="/blog" element={<BlogPage />} />
                <Route path="/blog/:slug" element={<BlogPostPage />} />
                <Route path="/rental-terms" element={<RentalTermsPage />} />
                <Route path="/legal/:doc" element={<LegalPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </AuthModalProvider>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
