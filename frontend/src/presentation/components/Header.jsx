import { useState } from 'react'
import { Link } from 'react-router-dom'
import Button from './Button'
import { useAuth } from '../hooks/useAuth'
import { useAuthModal } from '../hooks/useAuthModal'
import './Header.css'

const links = [
  { label: 'Каталог', to: '/catalog' },
  { label: 'Карта', to: '/#map' },
  { label: 'Про нас', to: '/#about' },
  { label: 'Блог', to: '/blog' },
  { label: 'Контакти', to: '/#contacts' },
]

export default function Header({ dark = false }) {
  const { user } = useAuth()
  const { openLogin } = useAuthModal()
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  const secondary = dark ? 'secondary-dark' : 'secondary'

  return (
    <header className={`header ${dark ? 'header--dark' : ''} ${open ? 'header--open' : ''}`}>
      <Link to="/" className="header__logo" onClick={close}>
        <span>Re</span>Bi
      </Link>

      <button
        type="button"
        className="header__burger"
        aria-label={open ? 'Закрити меню' : 'Відкрити меню'}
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
            <Link key={l.label} to={l.to} onClick={close}>
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="header__actions">
          <span className="header__lang">UA | EN</span>
          {user ? (
            <Button to="/account" variant={secondary} onClick={close}>
              {user.name}
            </Button>
          ) : (
            <Button
              type="button"
              variant={secondary}
              onClick={() => {
                close()
                openLogin()
              }}
            >
              Увійти
            </Button>
          )}
          <Button to="/catalog" onClick={close}>
            Забронювати
          </Button>
        </div>
      </div>
    </header>
  )
}
