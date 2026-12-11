import './Account.css'

const promos = [
  ['Кожна сьома доба — безкоштовно', 'Береш на тиждень, платиш за шість діб. Діє на всі моделі.'],
  ['Постійним клієнтам', 'Більше безкоштовних кілометрів та знижок на комісію. Скоро.'],
  ['Для кур’єрів', 'Вигідні тарифи довгострокової оренди від тижня й від місяця. Скоро.'],
]

export default function Promotions() {
  return (
    <>
      <div className="acc-banner">Постійним клієнтам — більше безкоштовних кілометрів та знижок!</div>
      <div className="acc-promos">
        {promos.map(([title, text]) => (
          <article key={title} className="acc-promo">
            <h3>{title}</h3>
            <p>{text}</p>
          </article>
        ))}
      </div>
    </>
  )
}
