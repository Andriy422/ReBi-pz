import { t } from '../../language'

const districts = [
  ['halytskyi', t('Галицький', 'Halytskyi')],
  ['zaliznychnyi', t('Залізничний', 'Zaliznychnyi')],
  ['lychakivskyi', t('Личаківський', 'Lychakivskyi')],
  ['sykhivskyi', t('Сихівський', 'Sykhivskyi')],
  ['frankivskyi', t('Франківський', 'Frankivskyi')],
  ['shevchenkivskyi', t('Шевченківський', 'Shevchenkivskyi')],
]

export default function DistrictSelect({ required = false, ...props }) {
  return (
    <select name="district" required={required} {...props}>
      <option value="">
        {required ? t('Оберіть район', 'Choose a district') : t('Усі райони Львова', 'All Lviv districts')}
      </option>
      {districts.map(([id, label]) => (
        <option key={id} value={id}>
          {label}
        </option>
      ))}
    </select>
  )
}
