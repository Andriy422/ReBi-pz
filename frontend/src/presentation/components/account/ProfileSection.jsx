import { t } from '../../../language'
import { useAuth } from '../../hooks/useAuth'
import { useAction } from '../../hooks/useApi'
import Button from '../Button'
import './Account.css'

export default function ProfileSection() {
  const { user, saveProfile } = useAuth()
  const { busy, error, version, run } = useAction()
  function save(e) {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.currentTarget))
    if (!data.phone) data.phone = null
    run(() => saveProfile(data))
  }
  return (
    <div className="stack">
      <form onSubmit={save} className="panel">
        <strong>{user.email}</strong>
        <label>
          {t('Ім’я та прізвище', 'Full name')}
          <input name="fullName" defaultValue={user.name} required maxLength={150} autoComplete="name" />
        </label>
        <label>
          {t('Телефон', 'Phone')}
          <input
            type="tel"
            name="phone"
            defaultValue={user.phone}
            pattern="[+]?[0-9]{9,15}"
            placeholder="+380XXXXXXXXX"
            autoComplete="tel"
          />
        </label>
        <Button disabled={busy}>{t('Зберегти зміни', 'Save changes')}</Button>
        {error ? (
          <p role="alert">{error}</p>
        ) : (
          version > 0 && <p role="status">{t('Зміни збережено', 'Changes saved')}</p>
        )}
      </form>
      {user.role === 'tenant' && (
        <article className="panel">
          <h3>{t('Здавайте свій транспорт в оренду', 'List your vehicle')}</h3>
          <p>
            {t(
              'Ви зможете публікувати оголошення й надалі орендувати транспорт.',
              'You can offer your own vehicles and continue renting from others.',
            )}
          </p>
          <Button to="/list" variant="secondary">{t('Здати свій транспорт','List my vehicle')}</Button>
        </article>
      )}
    </div>
  )
}
