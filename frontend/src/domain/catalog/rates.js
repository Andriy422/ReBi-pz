import { t } from '../../language.js'

export const rates = [
  ['Day', t('доба', 'day'), t('грн/добу', 'UAH/day')],
  ['Hour', t('година', 'hour'), t('грн/год', 'UAH/hour')],
  ['Week', t('тиждень', 'week'), t('грн/тиждень', 'UAH/week')],
  ['Month', t('місяць', 'month'), t('грн/місяць', 'UAH/month')],
]

export function rateLabel(model, all = false) {
  const labels = []
  for (const [unit, , label] of rates) {
    const price = model['pricePer' + unit] ?? model['price' + unit]
    if (price) labels.push(Number(price) + ' ' + label)
    if (labels.length && !all) break
  }
  return labels.join(' · ')
}

export function dailyEquivalent(m) {
  return m.pricePerDay || m.pricePerWeek / 7 || m.pricePerMonth / 30 || m.pricePerHour * 24
}

export function rentalDurations(m) {
  return [
    ...(m.pricePerHour ? [1, 2, 3, 4, 6, 8, 12] : []),
    ...(m.pricePerDay ? [24, 48, 72, 96, 120, 144, 168, 240, 336, 504, 672, 720] : []),
    ...(!m.pricePerDay && m.pricePerWeek ? [168, 336, 504, 672] : []),
    ...(!m.pricePerDay && m.pricePerMonth ? [720] : []),
  ]
}
