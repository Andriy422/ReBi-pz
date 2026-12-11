import { useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import './LoginCard.css'

// Картка входу: використовується і на сторінці /login, і в модальному вікні
export default function LoginCard({ onSignedIn }) {
  const { signIn } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const handleGoogle = async () => {
    setBusy(true)
    setError(null)
    try {
      await signIn()
      if (onSignedIn) onSignedIn()
    } catch {
      setError('Не вдалося увійти. Спробуйте ще раз.')
      setBusy(false)
    }
  }

  return (
    <section className="login__card">
      <div className="login__logo">
        <span>Re</span>Bi
      </div>
      <h1>Вхід до ReBi</h1>
      <p className="login__subtitle">Увійдіть через Google, щоб бронювати транспорт і керувати орендою</p>

      <button type="button" className="google-btn" onClick={handleGoogle} disabled={busy}>
        <span className="google-btn__g" aria-hidden="true">
          G
        </span>
        {busy ? 'Входимо…' : 'Продовжити з Google'}
      </button>

      {error && <p className="login__error">{error}</p>}

      <p className="login__legal">
        Продовжуючи, ви погоджуєтесь з Правилами користування та Політикою конфіденційності
      </p>
      <p className="login__demo">Демо-режим: вхід поки без сервера</p>
    </section>
  )
}
