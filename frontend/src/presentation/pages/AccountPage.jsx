import { useNavigate, useSearchParams } from 'react-router-dom'
import Header from '../components/Header'
import Button from '../components/Button'
import ActiveBookings from '../components/account/ActiveBookings'
import BookingHistory from '../components/account/BookingHistory'
import PaymentCards from '../components/account/PaymentCards'
import Promotions from '../components/account/Promotions'
import ProfileSection from '../components/account/ProfileSection'
import SettingsSection from '../components/account/SettingsSection'
import { useAuth } from '../hooks/useAuth'
import { useMyBookings } from '../hooks/useBookings'
import './AccountPage.css'

const sections = [
  { key: 'profile', label: 'Мій профіль', title: 'Мій профіль' },
  { key: 'active', label: 'Активні бронювання', title: 'Активні бронювання' },
  { key: 'history', label: 'Історія замовлень', title: 'Історія замовлень' },
  { key: 'cards', label: 'Платіжні картки', title: 'Платіжні картки' },
  { key: 'promos', label: 'Акції та знижки', title: 'Акції та знижки' },
  { key: 'settings', label: 'Налаштування', title: 'Налаштування' },
]

export default function AccountPage() {
  const { user, signOut } = useAuth()
  const { bookings, loading, reload } = useMyBookings()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()

  const requested = params.get('tab')
  const current = sections.find((s) => s.key === requested) ?? sections[1]

  const handleSignOut = async () => {
    await signOut()
    navigate('/', { replace: true })
  }

  const renderSection = () => {
    switch (current.key) {
      case 'profile':
        return <ProfileSection />
      case 'history':
        return loading ? <p>Завантаження…</p> : <BookingHistory bookings={bookings} />
      case 'cards':
        return <PaymentCards />
      case 'promos':
        return <Promotions />
      case 'settings':
        return <SettingsSection />
      default:
        return loading ? <p>Завантаження…</p> : <ActiveBookings bookings={bookings} onChanged={reload} />
    }
  }

  return (
    <>
      <Header />
      <div className="account">
        <aside className="account__side">
          <div className="account__profile">
            <span className="account__avatar">{user.name.charAt(0)}</span>
            <div>
              <strong>{user.name}</strong>
              <small>{user.email}</small>
            </div>
          </div>

          <nav className="account__menu">
            {sections.map((s) => (
              <button
                key={s.key}
                type="button"
                className={s.key === current.key ? 'is-active' : ''}
                onClick={() => setParams({ tab: s.key })}
              >
                {s.label}
              </button>
            ))}
          </nav>

          <Button variant="secondary" onClick={handleSignOut}>
            Вийти
          </Button>
        </aside>

        <section className="account__main">
          <h1>{current.title}</h1>
          {renderSection()}
          <p className="account__demo">Демо-дані: бронювання й налаштування зберігаються лише у вашому браузері</p>
        </section>
      </div>
    </>
  )
}
