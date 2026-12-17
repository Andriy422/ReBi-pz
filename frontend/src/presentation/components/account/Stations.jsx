import { validAddress } from '../../../domain/catalog/pickup'
import DistrictSelect from '../DistrictSelect'
import { t } from '../../../language'
import Button from '../Button'
import { useApi, useAction } from '../../hooks/useApi'

export default function Stations({ scope = 'landlord' }) {
  const action = useAction()
  const stations = useApi(scope + '/stations', action.version)
  async function create(e) {
    e.preventDefault()
    const form = e.currentTarget
    const address = form.elements.address
    if (!validAddress(address.value)) {
      address.setCustomValidity(t('Вкажіть вулицю й номер будинку', 'Enter a street and house number'))
      address.reportValidity()
      return
    }
    const data = Object.fromEntries(new FormData(form))
    if (
      await action.post(scope + '/stations', {
        ...data,
        latitude: Number(data.latitude),
        longitude: Number(data.longitude),
      })
    )
      form.reset()
  }
  return (
    <div className="stack">
      <form className="panel" onSubmit={create}>
        <h3>{t('Додати станцію', 'Add station')}</h3>
        <label>
          {t('Назва', 'Name')}
          <input required name="name" />
        </label>
        <label>
          {t('Адреса', 'Address')}
          <input required name="address" autoComplete="off" maxLength={255} onInput={(e) => e.target.setCustomValidity('')} />
        </label>
        <label>
          {t('Район Львова', 'Lviv district')}
          <DistrictSelect required />
        </label>
        <div className="fields">
          <label>
            {t('Широта', 'Latitude')}
            <input required type="number" name="latitude" min="49.74" max="49.95" step="any" />
          </label>
          <label>
            {t('Довгота', 'Longitude')}
            <input required type="number" name="longitude" min="23.85" max="24.2" step="any" />
          </label>
        </div>
        <Button disabled={action.busy}>{t('Додати', 'Add')}</Button>
      </form>
      {(action.error || stations.error) && (
        <p role="alert">{action.error || t('Станції недоступні', 'Stations unavailable')}</p>
      )}
      {stations.data?.map((s) => (
        <article className="panel" key={s.id}>
          <h3>{s.name}</h3>
          <p>{s.address}</p>
          <Button
            variant="secondary"
            disabled={action.busy}
            onClick={() => action.post(scope + '/stations/' + s.id, { isActive: !s.isActive })}
          >
            {s.isActive ? t('Приховати станцію', 'Hide station') : t('Активувати станцію', 'Activate station')}
          </Button>
        </article>
      ))}
    </div>
  )
}
