import { t } from '../../../language'
import { batteryLabels } from '../../../domain/entities/catalogModel'
import './SpecsCard.css'

export default function SpecsCard({ model }) {
  const rows = [
    [t('Потужність мотора', 'Motor power'), `${model.powerW}${t(' Вт', ' W')}`],
    [t('Батарея', 'Battery'), model.batteryWh ? `${model.batteryWh}${t(' Вт·год', ' Wh')}` : '—'],
    [t('Тип акумулятора', 'Battery type'), batteryLabels[model.batteryType]],
    [t('Запас ходу', 'Range'), `${t('до ', 'up to ')}${model.rangeKm}${t(' км', ' km')}`],
    [t('Макс. швидкість', 'Top speed'), `${model.maxSpeedKmh}${t(' км/год', ' km/h')}`],
    [t('Макс. навантаження', 'Max load'), model.maxLoadKg ? `${model.maxLoadKg}${t(' кг', ' kg')}` : '—'],
    [t('Вага', 'Weight'), model.weightKg ? `${model.weightKg}${t(' кг', ' kg')}` : '—'],
  ]

  return (
    <section className="specs">
      <h2>{t('Характеристики', 'Specifications')}</h2>
      <dl>
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
