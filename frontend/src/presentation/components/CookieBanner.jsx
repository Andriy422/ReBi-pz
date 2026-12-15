import { t } from '../../language'
import Button from './Button'
import { useCookieConsent } from '../hooks/useCookieConsent'
import './CookieBanner.css'

export default function CookieBanner() {
  const { loaded, choice, save } = useCookieConsent()

  if (!loaded || choice) return null

  return (
    <div className="cookie" role="dialog" aria-label="Cookie">
      <p>
        {t(
          'Ми використовуємо cookie для роботи сайту та аналітики.',
          'We use cookies to run this site and analyze its use.',
        )}
      </p>
      <div className="cookie__actions">
        <Button type="button" onClick={() => save('all')}>
          {t('Прийняти', 'Accept')}
        </Button>
        <Button type="button" variant="secondary" onClick={() => save('necessary')}>
          {t('Лише необхідні', 'Essential only')}
        </Button>
      </div>
    </div>
  )
}
