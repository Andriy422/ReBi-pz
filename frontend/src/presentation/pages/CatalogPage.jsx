import NotFoundPage from './NotFoundPage'
import { useSeo } from '../hooks/useSeo'
import { catalogPage, pageSize } from '../../domain/seo'
import { rateLabel } from '../../domain/catalog/rates'
import { t } from '../../language'
import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { useApi, useAction } from '../hooks/useApi'
import { useAuth } from '../hooks/useAuth'
import { useAuthModal } from '../hooks/useAuthModal'
import { searchDistrict } from '../../domain/catalog/location'
import DistrictSelect from '../components/DistrictSelect'
import { availableFor } from '../../domain/catalog/availability'
import PageLayout from '../components/PageLayout'
import FilterSidebar from '../components/catalog/FilterSidebar'
import CatalogCard from '../components/catalog/CatalogCard'
import Button from '../components/Button'
import { useCatalog } from '../hooks/useCatalog'
import { pluralModels } from '../utils/plural'
import { searchCatalog } from '../../application/useCases/catalog'
import { activeFilterChips, defaultFilters, removeFilterChip, sortOptions } from '../../domain/catalog/filters'
import './CatalogPage.css'

const VALID_TYPES = ['bike', 'moped']

function initialFilters(params) {
  return {
    ...defaultFilters,
    types: [...new Set(params.getAll('type').filter((type) => VALID_TYPES.includes(type)))],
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
  const [params, setParams] = useSearchParams()
  const { user } = useAuth()
  const { openLogin } = useAuthModal()
  const action = useAction()
  const favorites = useApi(user ? 'favorites' : null, action.version)
  const stations = useApi('stations')
  const start = params.get('start') || ''
  const district = params.has('district') ? searchDistrict(params) : ''
  const station = params.get('station') || ''
  const [compared, compare] = useState([])
  const page = catalogPage(params)
  const [extra, show] = useState(0)
  const offset = (page - 1) * pageSize
  const limit = offset + pageSize + extra
  function pageUrl(n) {
    const query = new URLSearchParams(params)
    if (n === 1) query.delete('page')
    else query.set('page', n)
    return '/catalog' + (query.size ? '?' + query : '')
  }
  function period(key, value) {
    const next = new URLSearchParams(params)
    if (key === 'district') next.delete('station')
    show(0)
    next.delete('page')
    if (key === 'station' && !value) next.set('district', '')
    if (value || key === 'district') next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true, state: { catalog: filters } })
  }
  function toggleFavorite(id) {
    if (!user) return openLogin()
    if (favorites.data) action.post('favorites/' + id, { selected: !favorites.data.includes(id) })
  }
  const { models, loading: loadingModels, error } = useCatalog()
  const loading = loadingModels || Boolean(district && stations.loading)
  const location = useLocation()
  const urlFilters = useMemo(() => initialFilters(params), [params])
  const filters = location.state?.catalog ?? urlFilters
  function setFilters(next) {
    const query = new URLSearchParams(params)
    query.delete('type')
    for (const type of next.types) query.append('type', type)
    if (next.query) query.set('q', next.query)
    else query.delete('q')
    show(0)
    query.delete('page')
    setParams(query, { replace: true, state: { catalog: next } })
  }
  const sort = sortOptions.find((option) => option.value === params.get('sort'))?.value ?? 'newest'
  const [view, setView] = useState('grid')
  const [resetVersion, setResetVersion] = useState(0)
  const [panelOpen, setPanelOpen] = useState(false)

  const locations = useMemo(() => new Map(stations.data?.map((s) => [s.id, s])), [stations.data])
  const results = useMemo(
    () =>
      searchCatalog(
        models.filter(
          (m) =>
            (!district || locations.get(m.stationId)?.district === district) &&
            availableFor(m, start, null, station),
        ),
        { filters, sort },
      ),
    [models, filters, sort, start, district, locations, station],
  )
  const brands = useMemo(() => [...new Set(models.map((m) => m.brand))].sort(), [models])
  const quick = useMemo(() => [...results].sort((a, b) => b.popularity - a.popularity).slice(0, 4), [results])
  const chips = activeFilterChips(filters)

  const reset = () => {
    setResetVersion((n) => n + 1)
    setParams({ district: '' }, { replace: true })
    show(0)
  }

  // Escape закриває шторку фільтрів
  useEffect(() => {
    if (!panelOpen) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') setPanelOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [panelOpen])

  const invalid = page === null || (!loading && !error && page > Math.max(1, Math.ceil(models.length / pageSize)))
  useSeo(!invalid, loading && !invalid)
  if (invalid) return <NotFoundPage />
  if (!loading && !error && !(district && stations.error) && page > 1 && offset >= results.length) {
    return <Navigate replace to={pageUrl(1)} state={{ catalog: filters }} />
  }

  return (
    <PageLayout>
      <div className="catalog">
        <header className="catalog__head">
          <h1>
            {t('Каталог транспорту', 'Vehicle catalog')}
            {page > 1 && t(' — сторінка ', ' — page ') + page}
          </h1>

          <form className="catalog__search" onSubmit={(e) => e.preventDefault()}>
            <input
              type="search"
              placeholder={t(
                'Пошук за назвою або моделлю: Rider X1, Himo…',
                'Search by name or model, e.g. Rider X1 or Himo…',
              )}
              value={filters.query}
              onChange={(e) => setFilters({ ...filters, query: e.target.value })}
            />
            <Button type="submit">{t('Знайти', 'Search')}</Button>
          </form>

          <div className="tools">
            <label>
              {t('Початок ', 'Pick-up time ')}
              <input type="datetime-local" value={start} onChange={(e) => period('start', e.target.value)} />
            </label>
            <label>
              {t('Локація ', 'Location ')}
              <DistrictSelect value={district} onChange={(e) => period('district', e.target.value)} />
            </label>
            {station && (
              <Button variant="secondary" onClick={() => period('station', '')}>
                {locations.get(Number(station.split(',')[0]))?.name || t('Точка на карті', 'Map location')} ×
              </Button>
            )}
            {district && stations.error && (
              <p role="alert">{t('Не вдалося завантажити локації', 'Could not load locations')}</p>
            )}
          </div>
          {(action.error || favorites.error) && (
            <p role="alert">{action.error || t('Обране недоступне', 'Favorites unavailable')}</p>
          )}
          {compared.length > 0 && (
            <section className="panel">
              <h2>
                {t('Порівняння · ', 'Compare · ')}
                {compared.length}/3
              </h2>
              <div className="fields">
                {models
                  .filter((m) => compared.includes(m.id))
                  .map((m) => (
                    <div key={m.id}>
                      <strong>{m.name}</strong>
                      <p>{rateLabel(m)}</p>
                      <p>
                        {t('Запас ходу · ', 'Range · ')}
                        {m.rangeKm}
                        {t(' км', ' km')}
                      </p>
                      <p>
                        {t('Швидкість · ', 'Speed · ')}
                        {m.maxSpeedKmh}
                        {t(' км/год', ' km/h')}
                      </p>
                      <p>
                        {t('Навантаження · ', 'Load · ')}
                        {m.maxLoadKg}
                        {t(' кг', ' kg')}
                      </p>
                      <button
                        className="btn btn--secondary"
                        onClick={() => compare(compared.filter((i) => i !== m.id))}
                      >
                        {t('Прибрати', 'Remove')}
                      </button>
                    </div>
                  ))}
              </div>
            </section>
          )}
          {quick.length > 0 && (
            <div className="catalog__quick">
              <span>{t('Швидкий вибір:', 'Quick picks')}</span>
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
            key={resetVersion}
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
                {t('Фільтри', 'Filters')}
                {chips.length > 0 ? ` (${chips.length})` : ''}
              </button>

              <strong>
                {loading
                  ? t('Завантаження…', 'Loading…')
                  : t(`Знайдено ${results.length} ${pluralModels(results.length)}`, `${results.length} results`)}
              </strong>

              <div className="catalog__controls">
                <div className="catalog__view" role="group" aria-label={t('Вигляд', 'View')}>
                  <button
                    type="button"
                    className={view === 'grid' ? 'is-active' : ''}
                    onClick={() => setView('grid')}
                  >
                    {t('Сітка', 'Grid')}
                  </button>
                  <button
                    type="button"
                    className={view === 'list' ? 'is-active' : ''}
                    onClick={() => setView('list')}
                  >
                    {t('Список', 'List')}
                  </button>
                </div>

                <label className="catalog__sort">
                  <span>{t('Сортування:', 'Sort by')}</span>
                  <select value={sort} onChange={(e) => period('sort', e.target.value)}>
                    {sortOptions.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {(chips.length > 0 || district || station || start) && (
              <div className="catalog__chips">
                {chips.map((c) => (
                  <button key={c.id} type="button" onClick={() => setFilters(removeFilterChip(filters, c.id))}>
                    {c.label} ✕
                  </button>
                ))}
                <button type="button" className="catalog__clear" onClick={reset}>
                  {t('Скинути все', 'Clear all')}
                </button>
              </div>
            )}

            {loading && <Skeleton view={view} />}
            {error && (
              <p className="catalog__note catalog__note--error">
                {t('Не вдалося завантажити каталог', 'Unable to load catalog')}
              </p>
            )}

            {!loading && !error && !(district && stations.error) && results.length === 0 && (
              <div className="catalog__empty">
                <h2>{t('Нічого не знайдено', 'No results')}</h2>
                <p>{t('Спробуйте змінити або скинути фільтри.', 'Try changing or clearing the filters.')}</p>
                <Button type="button" onClick={reset}>
                  {t('Скинути фільтри', 'Clear filters')}
                </Button>
              </div>
            )}

            <div className={`catalog__list catalog__list--${view}`}>
              {results.slice(offset, limit).map((m, i) => (
                <CatalogCard
                  priority={i === 0}
                  key={m.id}
                  model={m}
                  view={view}
                  query={params.toString()}
                  filters={filters}
                  saved={favorites.data?.includes(m.id)}
                  favorite={() => toggleFavorite(m.id)}
                  comparing={compared.includes(m.id)}
                  disabled={!compared.includes(m.id) && compared.length >= 3}
                  toggle={() =>
                    compare(compared.includes(m.id) ? compared.filter((i) => i !== m.id) : [...compared, m.id])
                  }
                />
              ))}
            </div>
            {results.length > pageSize && (
              <nav className="pager" aria-label={t('Сторінки каталогу', 'Catalog pages')}>
                {Array.from({ length: Math.ceil(results.length / pageSize) }, (_, i) => (
                  <Link
                    key={i}
                    to={pageUrl(i + 1)}
                    state={{ catalog: filters }}
                    aria-current={page === i + 1 ? 'page' : undefined}
                    onClick={() => {
                      show(0)
                      window.scrollTo(0, 0)
                    }}
                  >
                    {i + 1}
                  </Link>
                ))}
              </nav>
            )}
            {results.length > limit && (
              <Button onClick={() => show(extra + pageSize)}>{t('Показати більше', 'Show more')}</Button>
            )}
          </section>
        </div>
      </div>
    </PageLayout>
  )
}
