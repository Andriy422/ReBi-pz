import { useSettings } from '../../hooks/useSettings'
import './Account.css'

export default function SettingsSection() {
  const { settings, loading, save } = useSettings()

  if (loading) return <p>Завантаження…</p>

  return (
    <div className="acc-card">
      <label className="acc-switch">
        <input
          type="checkbox"
          checked={settings.emailNotifications}
          onChange={(e) => save({ emailNotifications: e.target.checked })}
        />
        <span>
          <strong>Email-сповіщення</strong>
          <small>Підтвердження бронювань і нагадування про завершення оренди</small>
        </span>
      </label>

      <label className="acc-switch">
        <input type="checkbox" checked disabled />
        <span>
          <strong>Мова інтерфейсу: українська</strong>
          <small>Англійська версія зʼявиться пізніше</small>
        </span>
      </label>
    </div>
  )
}
