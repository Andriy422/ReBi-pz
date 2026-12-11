import { useAuth } from '../../hooks/useAuth'
import './Account.css'

const roleLabels = { tenant: 'Орендар', landlord: 'Орендодавець', admin: 'Адміністратор' }

export default function ProfileSection() {
  const { user } = useAuth()

  return (
    <div className="acc-card">
      <dl className="acc-dl">
        <div>
          <dt>Імʼя</dt>
          <dd>{user.name}</dd>
        </div>
        <div>
          <dt>Email</dt>
          <dd>{user.email}</dd>
        </div>
        <div>
          <dt>Роль</dt>
          <dd>{roleLabels[user.role] ?? user.role}</dd>
        </div>
      </dl>
      <p className="acc-hint">Дані профілю беруться з вашого Google-акаунта.</p>
    </div>
  )
}
