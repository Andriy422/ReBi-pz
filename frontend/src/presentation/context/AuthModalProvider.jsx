import { useCallback, useEffect, useMemo, useState } from 'react'
import { AuthModalContext } from './AuthModalContext'
import LoginCard from '../components/LoginCard'
import '../components/LoginCard.css'

// Модальне вікно входу: відкривається з шапки та з форми бронювання
export function AuthModalProvider({ children }) {
  const [open, setOpen] = useState(false)
  const openLogin = useCallback(() => setOpen(true), [])
  const closeLogin = useCallback(() => setOpen(false), [])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const value = useMemo(() => ({ openLogin, closeLogin }), [openLogin, closeLogin])

  return (
    <AuthModalContext.Provider value={value}>
      {children}
      {open && (
        <div className="auth-modal__overlay" onClick={closeLogin}>
          <div
            className="auth-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Вхід"
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" className="auth-modal__close" aria-label="Закрити" onClick={closeLogin}>
              ✕
            </button>
            <LoginCard onSignedIn={closeLogin} />
          </div>
        </div>
      )}
    </AuthModalContext.Provider>
  )
}
