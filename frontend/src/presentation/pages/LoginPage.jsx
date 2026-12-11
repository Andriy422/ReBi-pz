import { Link, Navigate, useLocation } from 'react-router-dom'
import LoginCard from '../components/LoginCard'
import { useAuth } from '../hooks/useAuth'
import './LoginPage.css'

export default function LoginPage() {
  const { user, loading } = useAuth()
  const location = useLocation()
  const redirectTo = location.state?.from?.pathname || '/account'

  // уже увійшли — одразу на потрібну сторінку
  if (!loading && user) return <Navigate to={redirectTo} replace />

  return (
    <main className="login">
      <Link to="/" className="login__back">
        ← На головну
      </Link>
      <LoginCard />
    </main>
  )
}
