import { t } from '../../language'
import { container } from '../../di/container'
import { loadGoogleIdentity } from '../../infrastructure/googleIdentity'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import './LoginCard.css'

// Картка входу: використовується і на сторінці /login, і в модальному вікні
export default function LoginCard({ onSignedIn }) {
  const { signIn } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const button = useRef(null)
  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState('loading')

  const handleGoogle = useCallback(
    async (credential) => {
      setBusy(true)
      setError(null)
      try {
        await signIn(credential)
        onSignedIn?.()
      } catch (err) {
        const messages = {
          401: t(
            'Google не підтвердив вхід. Виберіть акаунт ще раз.',
            'Google could not verify your sign-in. Choose your account again.',
          ),
          403: t('Доступ до цього профілю обмежено.', 'Profile access is restricted.'),
          409: t('Ця адреса вже належить іншому профілю ReBi.', 'Another profile uses this address.'),
          429: t('Забагато спроб. Зачекайте хвилину.', 'Too many attempts. Wait a minute.'),
        }
        setError(messages[err.status] || t('Не вдалося увійти. Спробуйте ще раз.', 'Sign-in failed. Try again.'))
      } finally {
        setBusy(false)
      }
    },
    [onSignedIn, signIn],
  )

  useEffect(() => {
    if (container.demoAuth) return
    let active = true
    const target = button.current
    async function renderButton() {
      const { googleClientId } = await container.getAuthConfig()
      if (!active) return
      if (!googleClientId) return setStatus('disabled')
      const google = await loadGoogleIdentity()
      if (!active) return
      google.initialize({
        client_id: googleClientId,
        callback: ({ credential }) => {
          if (active && credential) handleGoogle(credential)
        },
      })
      google.renderButton(target, {
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        locale: document.documentElement.lang,
      })
      setStatus('ready')
    }
    renderButton().catch(() => {
      if (active) setStatus('failed')
    })
    return () => {
      active = false
      target.replaceChildren()
    }
  }, [attempt, handleGoogle])

  return (
    <section className="login__card">
      <div className="login__logo">
        <span>Re</span>Bi
      </div>
      <h1>{t('Вхід до ReBi', 'Sign in to ReBi')}</h1>
      <p className="login__subtitle">
        {t(
          'Увійдіть через Google, щоб бронювати транспорт і керувати орендою',
          'Sign in with Google to book and manage your rentals',
        )}
      </p>

      {container.demoAuth ? (
        <button type="button" className="google-btn" onClick={() => handleGoogle()} disabled={busy}>
          {t('Увійти в демо-профіль', 'Use demo account')}
        </button>
      ) : (
        <>
          <div ref={button} hidden={busy} />
          {status === 'loading' && <p role="status">{t('Завантажуємо кнопку Google…', 'Loading Google…')}</p>}
          {['failed', 'disabled'].includes(status) && (
            <>
              <p role="alert" className="login__error">
                {status === 'disabled'
                  ? t('Вхід через Google ще не налаштовано.', 'Google sign-in is not configured yet.')
                  : t('Не вдалося завантажити вхід через Google.', 'Unable to load Google sign-in.')}
              </p>
              <button
                type="button"
                className="google-btn"
                onClick={() => {
                  setStatus('loading')
                  setAttempt((n) => n + 1)
                }}
              >
                {t('Спробувати ще раз', 'Try again')}
              </button>
            </>
          )}
        </>
      )}
      {busy && <p role="status">{t('Входимо…', 'Signing in…')}</p>}
      {error && (
        <p role="alert" className="login__error">
          {error}
        </p>
      )}

      <p className="login__legal">
        {t(
          'Продовжуючи, ви погоджуєтесь з Правилами користування та Політикою конфіденційності',
          'By continuing you accept our Terms of Use and Privacy Policy.',
        )}
      </p>
    </section>
  )
}
