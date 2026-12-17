import { t } from '../../language'
import { useState, useSyncExternalStore } from 'react'
import ChatButton from './chat/ChatButton'
import { Link, useLocation } from 'react-router-dom'
import { language, changeLanguage } from '../../language'
import Button from './Button'
import { useAuth } from '../hooks/useAuth'
import { useApi } from '../hooks/useApi'
import { useAuthModal } from '../hooks/useAuthModal'
import './Header.css'

const narrow = window.matchMedia('(max-width: 1000px)')
function subscribe(listener) {
  narrow.addEventListener('change', listener)
  return () => narrow.removeEventListener('change', listener)
}

const links = [
  { label: t('Головна сторінка', 'Home'), to: '/' },
  { label: t('Каталог', 'Catalog'), to: '/catalog' },
  { label: t('Карта', 'Map'), to: '/#map' },

  { label: t('Блог', 'Blog'), to: '/blog' },
  { label: t('Контакти', 'Contacts'), to: '/#contacts' },
]

export default function Header({ dark = false }) {
  const { pathname, hash } = useLocation()
  const currentSection = pathname === '/' ? (hash === '#top' ? '/' : pathname + hash) : '/' + pathname.split('/')[1]
  const { user } = useAuth()
  const requests = useApi(user?.role === 'landlord' ? 'landlord/bookings?status=pending&limit=1' : null, 0, 30000)
  const { openLogin } = useAuthModal()
  const [open, setOpen] = useState(false)
  const close = (event) => {
    setOpen(false)
    const menu = event?.currentTarget?.closest('details')
    if (menu) menu.open = false
  }
  const mobile = useSyncExternalStore(subscribe, () => narrow.matches)
  const chat = user && user.role !== 'admin' && <ChatButton key={user.id} closeMenu={close} />
  const secondary = dark ? 'secondary-dark' : 'secondary'

  return (
    <div className={dark ? 'nav-bar nav-bar--dark' : 'nav-bar'}>
      <header className={`header ${dark ? 'header--dark' : ''} ${open ? 'header--open' : ''}`}>
        <Link to="/" className="header__logo" onClick={close}>
          <span>Re</span>Bi
        </Link>

        {mobile && chat}
        <button
          type="button"
          className="header__burger"
          aria-label={open ? t('Закрити меню', 'Close menu') : t('Відкрити меню', 'Open menu')}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <span />
          <span />
          <span />
        </button>

        <div className="header__menu">
          <nav className="header__nav">
            {links.map((l) => (
              <Link
                key={l.label}
                to={l.to}
                onClick={close}
                aria-current={currentSection === l.to ? 'location' : undefined}
              >
                {l.label}
              </Link>
            ))}
          </nav>

          <div className="header__actions">
            {requests.data?.total > 0 && (
              <Link className="request-count" onClick={close} to="/account?tab=requests">
                {t('Заявки', 'Requests')} · {requests.data.total}
              </Link>
            )}
            <select
              className="header__lang"
              aria-label={t('Мова / Language', 'Language')}
              value={language}
              onChange={(e) => changeLanguage(e.target.value)}
            >
              <option value="uk">UA</option>
              <option value="en">EN</option>
            </select>
            {!mobile && chat}
            {user ? (
              <details
                className="user-menu"
                onKeyDown={(e) => {
                  if (e.key === 'Escape') e.currentTarget.open = false
                }}
              >
                <summary>
                  {user.avatarUrl && (
                    <img className="user-img" src={user.avatarUrl} alt="" referrerPolicy="no-referrer" />
                  )}
                  {user.name.split(' ')[0]} ▾
                </summary>
                <div>
                  <Link to="/account?tab=profile" onClick={close}>
                    {t('Мій профіль', 'My profile')}
                  </Link>
                  <Link to="/account" onClick={close}>
                    {t('Бронювання', 'Bookings')}
                  </Link>
                  <Link to="/account?tab=favorites" onClick={close}>
                    {t('Обране', 'Favorites')}
                  </Link>
                  <Link to="/account?tab=settings" onClick={close}>
                    {t('Налаштування', 'Settings')}
                  </Link>
                  {user.role === 'landlord' && (
                    <>
                      <Link to="/account?tab=requests" onClick={close}>
                        {t('Вхідні заявки', 'Rental requests')}
                      </Link>
                      <Link to="/account?tab=fleet" onClick={close}>
                        {t('Мій транспорт', 'My vehicles')}
                      </Link>
                    </>
                  )}
                  {user.role === 'admin' && (
                    <Link to="/account?tab=queue" onClick={close}>
                      {t('Модерація', 'Moderation')}
                    </Link>
                  )}
                </div>
              </details>
            ) : (
              <Button
                type="button"
                variant={secondary}
                onClick={() => {
                  close()
                  openLogin()
                }}
              >
                {t('Увійти', 'Sign in')}
              </Button>
            )}
            <Button to={user?.role === 'admin' ? '/account?tab=queue' : '/list'} onClick={close}>
              {user?.role === 'admin' ? t('Модерація', 'Moderation') : t('+ Здати транспорт', '+ List a vehicle')}
            </Button>
          </div>
        </div>
      </header>
    </div>
  )
}
