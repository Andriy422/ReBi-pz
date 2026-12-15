import { t } from '../../../language'
import Button from '../Button'
import { postJson } from '../../../infrastructure/http/httpClient'
import { useAuth } from '../../hooks/useAuth'
import { useAction } from '../../hooks/useApi'

export default function SettingsSection() {
  const { user, saveProfile, signOut } = useAuth()
  const { busy, error, run } = useAction()
  return (
    <div className="panel">
      <label className="acc-switch">
        <input
          type="checkbox"
          disabled={busy}
          checked={!!user.emailNotifications}
          onChange={(e) => run(() => saveProfile({ emailNotifications: e.target.checked }))}
        />
        <span>
          <strong>{t('Email-сповіщення', 'Email notifications')}</strong>
          <small>
            {t(
              'Заявки, підтвердження, скасування й нагадування за годину до повернення.',
              'Get requests, confirmations, cancellations and a reminder one hour before return.',
            )}
          </small>
        </span>
      </label>
      <label>
        {t('Мова листів', 'Email language')}
        <select
          value={user.preferredLang}
          disabled={busy}
          onChange={(e) => run(() => saveProfile({ preferredLang: e.target.value }))}
        >
          <option value="uk">{t('Українська', 'Ukrainian')}</option>
          <option value="en">English</option>
        </select>
      </label>
      {user.role !== 'admin' && (
        <details>
          <summary>{t('Видалити профіль', 'Delete profile')}</summary>
          <p>
            {t(
              'Контактні дані й обране буде видалено, оголошення знято з прокату. Історія оренд та документи транспорту залишаться в системі.',
              'Your contact details and favorites will be removed and your listings retired. Rental history and vehicle documents will be retained.',
            )}
          </p>
          <Button
            variant="danger"
            disabled={busy}
            onClick={() => {
              const email = window.prompt(
                t('Для підтвердження видалення введіть email профілю', 'Enter your email to confirm deletion'),
              )
              if (email)
                run(async () => {
                  await postJson('/api/auth/close', { email })
                  await signOut()
                })
            }}
          >
            {t('Видалити мій профіль', 'Delete my profile')}
          </Button>
        </details>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
