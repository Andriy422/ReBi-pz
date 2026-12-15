import { t } from '../../../language'
import Icon from '../Icon'
import './HomeSections.css'

const items = [
  [
    'pin',
    t('Станції видачі', 'Pick-up stations'),
    t('Оберіть станцію на карті та побудуйте маршрут', 'Select a station on the map and get directions'),
  ],
  [
    'lock',
    t('Особистий кабінет', 'My account'),
    t('Керуйте своїми заявками після входу через Google', 'Sign in with Google to manage your requests'),
  ],
  [
    'doc',
    t('Деталі оренди', 'Rental details'),
    t('Час, адреси й вартість в одному місці', 'Time, addresses and cost in one place'),
  ],
  [
    'shield',
    t('Модерація', 'Moderation'),
    t('Перевірка документів і фото нових оголошень', 'We check photos and documents for new listings'),
  ],
]

export default function SafetySection() {
  return (
    <section id="safety" className="section">
      <header className="section__head">
        <h2>{t('Захист транспорту', 'Vehicle protection')}</h2>
        <p>{t('Як ми протидіємо крадіжкам та умисним поломкам', 'How we help prevent theft and damage')}</p>
      </header>
      <div className="hs-grid">
        {items.map(([icon, title, text]) => (
          <article key={title} className="hs-card">
            <span className="hs-icon">
              <Icon name={icon} />
            </span>
            <h3>{title}</h3>
            <p>{text}</p>
          </article>
        ))}
      </div>
    </section>
  )
}
