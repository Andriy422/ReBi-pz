import { t } from '../../language'
import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import './Faq.css'

const items = [
  [
    t('Які правила безпеки?', 'How do I ride safely?'),
    t(
      'Їдьте в шоломі, дотримуйтесь правил дорожнього руху та не перевищуйте швидкість, зазначену в характеристиках транспорту.',
      'Wear a helmet, follow traffic rules and observe speed limits.',
    ),
  ],
  [
    t('Як перевірити доступність?', 'How can I check availability?'),
    t(
      'Виберіть час початку та тривалість у картці моделі. Ми перевіримо цей період перед бронюванням.',
      'Select the start time and duration on the vehicle page. We check availability before booking.',
    ),
  ],
  [
    t('Що робити при поломці?', 'What if my ride breaks down?'),
    t(
      'Зупиніться в безпечному місці й зверніться до підтримки 24/7, ми допоможемо.',
      'Stop in a safe place and contact support.',
    ),
  ],
  [
    t('Що робити при розрядці?', 'What if the battery runs out?'),
    t(
      'Напишіть у підтримку: підкажемо найближчу точку, де можна замінити акумулятор.',
      'Ask support for the nearest station with a replacement battery.',
    ),
  ],
]

// Весь блок FAQ — випадаючий: за замовчуванням згорнутий.
// Перехід за посиланням /#faq розкриває його автоматично.
export default function Faq() {
  const { hash, key } = useLocation()
  const [panel, setPanel] = useState({ key: null, open: false })
  const [active, setActive] = useState(null)

  const open = panel.key === key ? panel.open : hash === '#faq'

  return (
    <section id="faq" className="section">
      <button
        type="button"
        className={`faq-toggle ${open ? 'is-open' : ''}`}
        aria-expanded={open}
        aria-controls="faq-panel"
        onClick={() => setPanel({ key, open: !open })}
      >
        <span>
          <strong>{t('Часті запитання', 'Frequently asked questions')}</strong>
          <small>
            {t('Правила безпеки, доступність, що робити при поломці', 'Safety, availability and breakdowns')}
          </small>
        </span>
        <span className="faq-toggle__icon">{open ? '−' : '+'}</span>
      </button>

      {open && (
        <div id="faq-panel" className="faq">
          {items.map(([question, answer], i) => {
            const isOpen = active === i
            return (
              <div key={question} className={`faq__item ${isOpen ? 'is-open' : ''}`}>
                <button
                  type="button"
                  className="faq__question"
                  aria-expanded={isOpen}
                  onClick={() => setActive(isOpen ? null : i)}
                >
                  <span>{question}</span>
                  <span className="faq__icon">{isOpen ? '−' : '+'}</span>
                </button>
                {isOpen && <p className="faq__answer">{answer}</p>}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
