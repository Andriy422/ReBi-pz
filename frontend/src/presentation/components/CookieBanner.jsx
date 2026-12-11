import Button from './Button'
import { useCookieConsent } from '../hooks/useCookieConsent'
import './CookieBanner.css'

export default function CookieBanner() {
  const { loaded, choice, save } = useCookieConsent()

  if (!loaded || choice) return null

  return (
    <div className="cookie" role="dialog" aria-label="Cookie">
      <p>Ми використовуємо cookie для роботи сайту та аналітики.</p>
      <div className="cookie__actions">
        <Button type="button" onClick={() => save('all')}>
          Прийняти
        </Button>
        <Button type="button" variant="secondary" onClick={() => save('necessary')}>
          Лише необхідні
        </Button>
      </div>
    </div>
  )
}
