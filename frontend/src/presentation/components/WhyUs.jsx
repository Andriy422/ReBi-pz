import { t } from '../../language'
import Icon from './Icon'
import './WhyUs.css'

const items = [
  [
    'bolt',
    t('Нові акумулятори', 'New batteries'),
    t('Перевірена техніка та великий запас ходу', 'Reliable vehicles with plenty of range'),
  ],
  [
    'clock',
    t('Підтримка 24/7', '24/7 support'),
    t('Допоможемо при поломці чи розрядці', 'Get help with breakdowns or low batteries'),
  ],
  [
    'tag',
    t('Вигідна ціна', 'Fair prices'),
    t('На рівні ринку або трохи нижче на старті', 'Compare daily and hourly rates'),
  ],
]

export default function WhyUs() {
  return (
    <section id="about" className="section">
      <header className="section__head">
        <h2>{t('Чому саме ми', 'Why ReBi?')}</h2>
        <p>{t('Надійний транспорт і чесні ціни', 'Reliable transport and clear prices')}</p>
      </header>
      <div className="why__grid">
        {items.map(([icon, title, text]) => (
          <article key={title} className="why__card">
            <span className="why__icon">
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
