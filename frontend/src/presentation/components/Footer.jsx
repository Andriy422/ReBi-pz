import { Link } from 'react-router-dom'
import './Footer.css'

const columns = [
  [
    'Навігація',
    [
      ['Каталог', '/catalog'],
      ['Карта', '/#map'],
      ['Про нас', '/#about'],
    ],
  ],
  [
    'Підтримка',
    [
      ['Умови оренди', '/rental-terms'],
      ['Питання та відповіді', '/#faq'],
      ['Блог', '/blog'],
    ],
  ],
  [
    'Документи',
    [
      ['Договір оферти', '/legal/offer'],
      ['Політика конфіденційності', '/legal/privacy'],
      ['Правила користування', '/legal/rules'],
    ],
  ],
]

export default function Footer() {
  return (
    <footer id="contacts" className="footer">
      <div className="footer__inner">
        <div className="footer__brand">
          <div className="footer__logo">
            <span>Re</span>Bi
          </div>
          <p>Більше ніж оренда — це свобода руху.</p>
        </div>

        {columns.map(([title, links]) => (
          <div key={title} className="footer__col">
            <h4>{title}</h4>
            <ul>
              {links.map(([label, to]) => (
                <li key={label}>
                  <Link to={to}>{label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="footer__bottom">
        <span>© 2026 ReBi. Всі права захищені.</span>
        <span>м. Львів</span>
      </div>
    </footer>
  )
}
