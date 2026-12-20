import { t } from '../../language'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Header from '../components/Header'
import Button from '../components/Button'
import Bookings from '../components/account/Bookings'
import Stations from '../components/account/Stations'
import Articles from '../components/account/Articles'
import Calendar from '../components/account/Calendar'
import Fleet from '../components/account/Fleet'
import Admin from '../components/account/Admin'
import Favorites from '../components/account/Favorites'
import ProfileSection from '../components/account/ProfileSection'
import SettingsSection from '../components/account/SettingsSection'
import { useAuth } from '../hooks/useAuth'

import './AccountPage.css'

const common = [
  { key: 'profile', label: t('Мій профіль', 'My profile'), title: t('Мій профіль', 'My profile') },
  {
    key: 'active',
    label: t('Активні бронювання', 'Active bookings'),
    title: t('Активні бронювання', 'Active bookings'),
  },
  {
    key: 'history',
    label: t('Історія замовлень', 'Booking history'),
    title: t('Історія замовлень', 'Booking history'),
  },
  { key: 'favorites', label: t('Обране', 'Favorites'), title: t('Обране', 'Favorites') },
  { key: 'settings', label: t('Налаштування', 'Settings'), title: t('Налаштування', 'Settings') },
]

export default function AccountPage() {
  const { user, signOut } = useAuth()
  const sections = [...common]
  if (['landlord', 'admin'].includes(user.role))
    sections.push(
      { key: 'fleet', label: t('Мій транспорт', 'My vehicles') },
      { key: 'calendar', label: t('Календар', 'Calendar') },
      { key: 'requests', label: t('Заявки на оренду', 'Rental requests') },
    )
  if (user.role === 'admin')
    sections.push(
      { key: 'vehicles', label: t('Оголошення', 'Listings') },
      { key: 'queue', label: t('Модерація', 'Moderation') },
      { key: 'users', label: t('Користувачі', 'Users') },
      { key: 'rentals', label: t('Усі бронювання', 'All bookings') },
      { key: 'stations', label: t('Станції платформи', 'Platform stations') },
      { key: 'articles', label: t('Статті', 'Articles') },
    )
  const [params, setParams] = useSearchParams()

  const requested = params.get('tab')
  const current =
    sections.find((s) => s.key === requested) ??
    (user.role === 'admin' ? sections.find((s) => s.key === 'queue') : sections[1])

  const [logoutFailed, setLogoutFailed] = useState(false)
  const handleSignOut = async () => {
    try {
      await signOut()
      // A fresh document also discards private UI state and avoids a competing /login redirect.
      window.location.replace('/')
    } catch {
      setLogoutFailed(true)
    }
  }

  const renderSection = () => {
    switch (current.key) {
      case 'profile':
        return <ProfileSection />
      case 'history':
        return <Bookings history />
      case 'favorites':
        return <Favorites />
      case 'settings':
        return <SettingsSection />
      case 'fleet':
        return <Fleet />
      case 'stations':
        return <Stations scope={user.role} />
      case 'calendar':
        return <Calendar />
      case 'articles':
        return <Articles />
      case 'requests':
        return <Bookings side="landlord" />
      case 'users':
        return <Admin users />
      case 'vehicles':
        return <Admin vehicles />
      case 'queue':
        return <Admin />
      case 'rentals':
        return <Bookings side="admin" />
      default:
        return <Bookings />
    }
  }

  return (
    <>
      <Header />
      <div className="account">
        <aside className="account__side">
          <div className="account__profile">
            <span className="account__avatar">
              {user.avatarUrl ? (
                <img alt="" src={user.avatarUrl} referrerPolicy="no-referrer" />
              ) : (
                user.name.charAt(0)
              )}
            </span>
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
            {t('Вийти', 'Sign out')}
          </Button>
          {logoutFailed && (
            <p role="alert">
              {t(
                'Не вдалося вийти. Перевірте з’єднання і спробуйте ще раз.',
                'Sign-out failed. Check your connection and try again.',
              )}
            </p>
          )}
        </aside>

        <section className="account__main">
          <h1>{current.title || current.label}</h1>
          <div key={user.id + '-' + current.key}>{renderSection()}</div>
        </section>
      </div>
    </>
  )
}
