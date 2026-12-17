import { t } from '../../language'
import { useNavigate } from 'react-router-dom'
import { defaultDistrict } from '../../domain/catalog/location'
import DistrictSelect from './DistrictSelect'
import { defaultBookingWindow, toLocalInputValue } from '../utils/datetime'
import Button from './Button'
import './Hero.css'

export default function Hero() {
  const navigate = useNavigate()
  function search(e) {
    e.preventDefault()
    const start = e.currentTarget.elements.start
    start.min = toLocalInputValue(new Date())
    if (!start.reportValidity()) return
    navigate('/catalog?' + new URLSearchParams(new FormData(e.currentTarget)))
  }
  return (
    <section className="hero">
      <h1 className="hero__title">
        {t('Оренда електровелосипедів та електромопедів ', 'Rent directly from owners ')}
        <span>{t('у Львові', 'in Lviv')}</span>
      </h1>
      <p className="hero__subtitle">
        {t(
          'Орендуй електровелосипед чи мопед у людей поруч або запропонуй свій транспорт для оренди.',
          'Rent an e-bike or moped from someone nearby, or list your own vehicle.',
        )}
      </p>
      <div className="hero-links">
        <Button to="/catalog">{t('Переглянути оголошення', 'Browse listings')}</Button>
        <Button to="/list" variant="secondary-dark">
          {t('Здати свій транспорт', 'List my vehicle')}
        </Button>
      </div>
      <form className="search" onSubmit={search}>
        <label className="search__field">
          <span>{t('Що орендувати?', 'Vehicle type')}</span>
          <select name="type">
            <option value="">{t('Усі моделі', 'All models')}</option>
            <option value="bike">{t('Велосипед', 'Bike')}</option>
            <option value="moped">{t('Мопед', 'Moped')}</option>
          </select>
        </label>
        <label className="search__field">
          <span>{t('Початок', 'Pick-up time')}</span>
          <input type="datetime-local" name="start"
            min={toLocalInputValue(new Date())}
            onFocus={(e) => { e.target.min = toLocalInputValue(new Date()) }}
            defaultValue={defaultBookingWindow().start} required />
        </label>
        <label className="search__field">
          <span>{t('Локація', 'Location')}</span>
          <DistrictSelect defaultValue={defaultDistrict} />
        </label>
        <Button type="submit">{t('Знайти', 'Search')}</Button>
      </form>
    </section>
  )
}
