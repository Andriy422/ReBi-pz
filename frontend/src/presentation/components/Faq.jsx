import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import './Faq.css'

const items = [
  ['Які правила безпеки?', 'Їдьте в шоломі, дотримуйтесь правил дорожнього руху та не перевищуйте швидкість, зазначену в характеристиках транспорту.'],
  ['Чи потрібна застава?', 'Так, застава блокується на картці й повертається після здачі транспорту без пошкоджень.'],
  ['Що робити при поломці?', 'Зупиніться в безпечному місці й зверніться до підтримки 24/7, ми допоможемо.'],
  ['Що робити при розрядці?', 'Напишіть у підтримку: підкажемо найближчу точку, де можна замінити акумулятор.'],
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
          <strong>Часті запитання</strong>
          <small>Правила безпеки, застава, що робити при поломці</small>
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
