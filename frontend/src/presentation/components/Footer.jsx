import { services } from '../../domain/services'
import { t } from '../../language'
import { Link } from 'react-router-dom'
import './Footer.css'

const columns = [
  [
    t('Навігація', 'Explore'),
    [
      [t('Каталог', 'Catalog'), '/catalog'],
      [t('Карта', 'Map'), '/#map'],
      ...services.map(s => [t(...s.label), s.path]),
    ],
  ],
  [
    t('Підтримка', 'Support'),
    [
      [t('Умови оренди', 'Rental terms'), '/rental-terms'],
      [t('Питання та відповіді', 'FAQ'), '/#faq'],
      [t('Блог', 'Blog'), '/blog'],
    ],
  ],
  [
    t('Документи', 'Documents'),
    [
      [t('Договір оферти', 'Rental agreement'), '/legal/offer'],
      [t('Політика конфіденційності', 'Privacy policy'), '/legal/privacy'],
      [t('Правила користування', 'Terms of use'), '/legal/rules'],
    ],
  ],
]

export default function Footer() {
  const phone = import.meta.env.VITE_CONTACT_PHONE || '066 973 12 77'
  const email = import.meta.env.VITE_CONTACT_EMAIL || 'vgunko425@gmail.com'
  const social = import.meta.env.VITE_SOCIAL_URL
  return (
    <footer id="contacts" className="footer">
      <div className="footer__inner">
        <div className="footer__brand">
          <div className="footer__logo">
            <span>Re</span>Bi
          </div>
          <p>{t('Більше ніж оренда — це свобода руху.', 'More freedom to explore.')}</p>
          <h4>{t('Контакти', 'Contacts')}</h4>
          <a href={'tel:' + phone.replace(/\s/g, '')}>{phone}</a>
          <a href={'mailto:' + email}>{email}</a>
          {social?.startsWith('https://') && (
            <p>
              <a href={social} rel="noreferrer" target="_blank">
                {t('Ми в соцмережах', 'Social media')} ↗
              </a>
            </p>
          )}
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
        <span>{t('© 2026 ReBi. Всі права захищені.', '© 2026 ReBi. All rights reserved.')}</span>
        <span>{t('м. Львів', 'Lviv')}</span>
      </div>
    </footer>
  )
}
