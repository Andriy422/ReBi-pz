import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider } from './presentation/context/AuthProvider'
import { ToastProvider } from './presentation/context/ToastProvider'
import { AuthModalProvider } from './presentation/context/AuthModalProvider'
import ScrollToHash from './presentation/components/ScrollToHash'
import CookieBanner from './presentation/components/CookieBanner'
import ProtectedRoute from './presentation/components/ProtectedRoute'
import ListingPage from './presentation/pages/ListingPage'
import HomePage from './presentation/pages/HomePage'
import LoginPage from './presentation/pages/LoginPage'
import AccountPage from './presentation/pages/AccountPage'
import CatalogPage from './presentation/pages/CatalogPage'
import VehiclePage from './presentation/pages/VehiclePage'
import BookingSuccessPage from './presentation/pages/BookingSuccessPage'
import BlogPage from './presentation/pages/BlogPage'
import BlogPostPage from './presentation/pages/BlogPostPage'
import RentalTermsPage from './presentation/pages/RentalTermsPage'
import LegalPage from './presentation/pages/LegalPage'
import NotFoundPage from './presentation/pages/NotFoundPage'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <AuthModalProvider>
            <ScrollToHash />
            <CookieBanner />
            <Routes>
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
          </AuthModalProvider>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
