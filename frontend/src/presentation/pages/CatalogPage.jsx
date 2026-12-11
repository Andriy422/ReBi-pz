import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import PageLayout from '../components/PageLayout'
import FilterSidebar from '../components/catalog/FilterSidebar'
import CatalogCard from '../components/catalog/CatalogCard'
import Button from '../components/Button'
import { useCatalog } from '../hooks/useCatalog'
import { pluralModels } from '../utils/plural'
import { searchCatalog } from '../../application/useCases/catalog'
import { activeFilterChips, defaultFilters, removeFilterChip, sortOptions } from '../../domain/catalog/filters'
import './CatalogPage.css'

const VALID_TYPES = ['bike', 'moped', 'scooter']

function initialFilters(params) {
  const type = params.get('type')
  return {
    ...defaultFilters,
    types: VALID_TYPES.includes(type) ? [type] : [],
    query: params.get('q') ?? '',
  }
}

function Skeleton({ view }) {
  return (
    <div className={`catalog__list catalog__list--${view}`} aria-hidden="true">
      {[1, 2, 3].map((i) => (
        <div key={i} className="skeleton-card">
          <div className="skeleton skeleton--photo" />
          <div className="skeleton skeleton--line" />
          <div className="skeleton skeleton--line short" />
        </div>
      ))}
    </div>
  )
}

export default function CatalogPage() {
  const [params] = useSearchParams()
  const { models, loading, error } = useCatalog()
  const [filters, setFilters] = useState(() => initialFilters(params))
  const [sort, setSort] = useState('popular')
  const [view, setView] = useState('grid')
  const [panelOpen, setPanelOpen] = useState(false)

  const results = useMemo(() => searchCatalog(models, { filters, sort }), [models, filters, sort])
  const brands = useMemo(() => [...new Set(models.map((m) => m.brand))].sort(), [models])
  const quick = useMemo(() => [...models].sort((a, b) => b.popularity - a.popularity).slice(0, 4), [models])
  const chips = activeFilterChips(filters)

  const reset = () => setFilters(defaultFilters)

  // Escape закриває шторку фільтрів
  useEffect(() => {
    if (!panelOpen) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') setPanelOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [panelOpen])

  return (
    <PageLayout>
      <div className="catalog">
        <header className="catalog__head">
          <h1>Каталог транспорту</h1>

          <form className="catalog__search" onSubmit={(e) => e.preventDefault()}>
            <input
              type="search"
              placeholder="Пошук за назвою або моделлю: Xiaomi, Rider X1, Kugoo…"
              value={filters.query}
              onChange={(e) => setFilters({ ...filters, query: e.target.value })}
            />
            <Button type="submit">Знайти</Button>
          </form>

          {quick.length > 0 && (
            <div className="catalog__quick">
              <span>Швидкий вибір:</span>
              {quick.map((m) => (
                <button key={m.id} type="button" onClick={() => setFilters({ ...filters, query: m.name })}>
                  {m.name}
                </button>
              ))}
            </div>
          )}
        </header>

        <div className="catalog__body">
          {panelOpen && <div className="filters-overlay" onClick={() => setPanelOpen(false)} />}

          <FilterSidebar
            filters={filters}
            onChange={setFilters}
            brands={brands}
            total={results.length}
            onReset={reset}
            onApply={() => setPanelOpen(false)}
            onClose={() => setPanelOpen(false)}
            open={panelOpen}
          />

          <section className="catalog__results">
            <div className="catalog__bar">
              <button type="button" className="catalog__toggle" onClick={() => setPanelOpen(true)}>
                Фільтри{chips.length > 0 ? ` (${chips.length})` : ''}
              </button>

              <strong>
                {loading ? 'Завантаження…' : `Знайдено ${results.length} ${pluralModels(results.length)}`}
              </strong>

              <div className="catalog__controls">
                <div className="catalog__view" role="group" aria-label="Вигляд">
                  <button type="button" className={view === 'grid' ? 'is-active' : ''} onClick={() => setView('grid')}>
                    Сітка
                  </button>
                  <button type="button" className={view === 'list' ? 'is-active' : ''} onClick={() => setView('list')}>
                    Список
                  </button>
                </div>

                <label className="catalog__sort">
                  <span>Сортування:</span>
                  <select value={sort} onChange={(e) => setSort(e.target.value)}>
                    {sortOptions.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {chips.length > 0 && (
              <div className="catalog__chips">
                {chips.map((c) => (
                  <button key={c.id} type="button" onClick={() => setFilters(removeFilterChip(filters, c.id))}>
                    {c.label} ✕
                  </button>
                ))}
                <button type="button" className="catalog__clear" onClick={reset}>
                  Скинути все
                </button>
              </div>
            )}

            {loading && <Skeleton view={view} />}
            {error && <p className="catalog__note catalog__note--error">Не вдалося завантажити каталог</p>}

            {!loading && !error && results.length === 0 && (
              <div className="catalog__empty">
                <h2>Нічого не знайдено</h2>
                <p>Спробуйте змінити або скинути фільтри.</p>
                <Button type="button" onClick={reset}>
                  Скинути фільтри
                </Button>
              </div>
            )}

            <div className={`catalog__list catalog__list--${view}`}>
              {results.map((m) => (
                <CatalogCard key={m.id} model={m} view={view} />
              ))}
            </div>
          </section>
        </div>
      </div>
    </PageLayout>
  )
}
