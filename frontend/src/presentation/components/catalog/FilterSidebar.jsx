import { t } from '../../../language'
import { useState } from 'react'
import { vehicleTypeLabel } from '../../../domain/entities/vehicle'
import { batteryLabels, optionLabels, rangeLabels } from '../../../domain/entities/catalogModel'
import { LOAD_RANGE, POWER_RANGE, PRICE_RANGE, SPEED_RANGE } from '../../../domain/catalog/filters'
import { pluralModels } from '../../utils/plural'
import Button from '../Button'
import DualRangeSlider from './DualRangeSlider'
import './FilterSidebar.css'

const toggle = (list, value) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value])

function Group({ title, children }) {
  return (
    <section className="fgroup">
      <h3>{title}</h3>
      {children}
    </section>
  )
}

function Check({ label, checked, onChange }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={onChange} />
      <span>{label}</span>
    </label>
  )
}

// На десктопі — бічна панель, на телефоні — шторка (drawer) ліворуч
export default function FilterSidebar({ filters, onChange, brands, total, onReset, onApply, onClose, open }) {
  const [brandQuery, setBrandQuery] = useState('')
  const [showAllBrands, setShowAllBrands] = useState(false)
  const set = (patch) => onChange({ ...filters, ...patch })

  const visibleBrands = brands.filter((b) => b.toLowerCase().includes(brandQuery.trim().toLowerCase()))
  const shownBrands = showAllBrands || brandQuery ? visibleBrands : visibleBrands.slice(0, 5)

  return (
    <aside className={`filters ${open ? 'is-open' : ''}`} aria-label={t('Фільтри', 'Filters')}>
      <div className="filters__head">
        <h2>{t('Фільтри', 'Filters')}</h2>
        <div className="filters__head-actions">
          <button type="button" className="filters__reset" onClick={onReset}>
            {t('Скинути все', 'Clear all')}
          </button>
          <button
            type="button"
            className="filters__close"
            onClick={onClose}
            aria-label={t('Закрити фільтри', 'Close filters')}
          >
            ✕
          </button>
        </div>
      </div>

      <Group title={t('Тип транспорту', 'Vehicle type')}>
        {Object.entries(vehicleTypeLabel)
          .filter(([value]) => value !== 'scooter')
          .map(([value, label]) => (
            <Check
              key={value}
              label={label}
              checked={filters.types.includes(value)}
              onChange={() => set({ types: toggle(filters.types, value) })}
            />
          ))}
      </Group>

      <Group title={t('Бренд / модель', 'Brand / model')}>
        <input
          className="finput"
          placeholder={t('Знайти бренд…', 'Find a brand…')}
          value={brandQuery}
          onChange={(e) => setBrandQuery(e.target.value)}
        />
        {shownBrands.map((b) => (
          <Check
            key={b}
            label={b}
            checked={filters.brands.includes(b)}
            onChange={() => set({ brands: toggle(filters.brands, b) })}
          />
        ))}
        {!brandQuery && visibleBrands.length > 5 && (
          <button type="button" className="filters__more" onClick={() => setShowAllBrands(!showAllBrands)}>
            {showAllBrands
              ? t('Показати менше', 'Show less')
              : t(`Показати ще ${visibleBrands.length - 5}`, `Show ${visibleBrands.length - 5} more`)}
          </button>
        )}
      </Group>

      <Group title={t('Запас ходу', 'Range')}>
        <div className="fchips">
          {Object.entries(rangeLabels).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={`fchip ${filters.ranges.includes(value) ? 'is-active' : ''}`}
              onClick={() => set({ ranges: toggle(filters.ranges, value) })}
            >
              {label}
            </button>
          ))}
        </div>
      </Group>

      <Group title={t('Максимальна швидкість', 'Top speed')}>
        <DualRangeSlider
          {...SPEED_RANGE}
          value={filters.speed}
          onChange={(speed) => set({ speed })}
          unit={t('км/год', 'km/h')}
        />
      </Group>

      <Group title={t('Потужність мотора', 'Motor power')}>
        <DualRangeSlider
          {...POWER_RANGE}
          value={filters.power}
          onChange={(power) => set({ power })}
          unit={t('Вт', 'W')}
        />
      </Group>

      <Group title={t('Максимальне навантаження', 'Max load')}>
        <input
          className="frange"
          type="range"
          min={LOAD_RANGE.min}
          max={LOAD_RANGE.max}
          step={LOAD_RANGE.step}
          value={filters.maxLoad}
          onChange={(e) => set({ maxLoad: Number(e.target.value) })}
          aria-label={t('Максимальне навантаження', 'Max load')}
        />
        <small className="filters__hint">
          {filters.maxLoad === 0 ? t('будь-яке', 'any') : t(`до ${filters.maxLoad} кг`, `up to ${filters.maxLoad} kg`)}
        </small>
      </Group>

      <Group title={t('Акумулятор', 'Battery')}>
        {Object.entries(batteryLabels).map(([value, label]) => (
          <Check
            key={value}
            label={label}
            checked={filters.batteries.includes(value)}
            onChange={() => set({ batteries: toggle(filters.batteries, value) })}
          />
        ))}
      </Group>

      <Group title={t('Додаткові опції', 'Extras')}>
        {Object.entries(optionLabels).map(([value, label]) => (
          <Check
            key={value}
            label={label}
            checked={filters.options.includes(value)}
            onChange={() => set({ options: toggle(filters.options, value) })}
          />
        ))}
      </Group>

      <Group title={t('Вік водія', 'Rider age')}>
        <div className="fchips">
          {[14, 16, 18].map((age) => (
            <button
              key={age}
              type="button"
              className={`fchip ${filters.driverAge === age ? 'is-active' : ''}`}
              onClick={() => set({ driverAge: filters.driverAge === age ? null : age })}
            >
              {t('від ', 'from ')}
              {age}
            </button>
          ))}
        </div>
      </Group>

      <Group title={t('Ціна в перерахунку на добу', 'Daily equivalent')}>
        <DualRangeSlider
          {...PRICE_RANGE}
          value={filters.price}
          onChange={(price) => set({ price })}
          unit={t('грн', 'UAH')}
        />
      </Group>

      <Group title={t('Доступність', 'Availability')}>
        <Check
          label={t('Лише вільні зараз', 'Available now')}
          checked={filters.onlyAvailable}
          onChange={() => set({ onlyAvailable: !filters.onlyAvailable })}
        />
      </Group>

      <div className="filters__actions">
        <Button type="button" onClick={onApply}>
          {t('Показати ', 'Show ')}
          {total} {pluralModels(total)}
        </Button>
        <Button type="button" variant="secondary" onClick={onReset}>
          {t('Скинути', 'Reset')}
        </Button>
      </div>
    </aside>
  )
}
