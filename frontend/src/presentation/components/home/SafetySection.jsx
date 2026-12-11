import Icon from '../Icon'
import './HomeSections.css'

const items = [
  ['pin', 'GPS-трекер', 'Відстеження місцезнаходження та пробігу в адмінці'],
  ['lock', 'Застава', 'Блокується на картці й повертається після здачі транспорту'],
  ['doc', 'Договір оренди', 'Електронний договір із умовами та відповідальністю клієнта'],
  ['shield', 'Чорний список', 'Блокування порушників і фото-фіксація стану при видачі'],
]

export default function SafetySection() {
  return (
    <section id="safety" className="section">
      <header className="section__head">
        <h2>Захист транспорту</h2>
        <p>Як ми протидіємо крадіжкам та умисним поломкам</p>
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
