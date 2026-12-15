import { t } from '../../../language'
import { useState } from 'react'
import Button from '../Button'
import { useApi, useAction } from '../../hooks/useApi'

function Evidence({ id }) {
  const docs = useApi('admin/vehicles/' + id + '/documents')
  return (
    <div className="tools">
      {docs.data?.map((d) => (
        <a key={d.id} href={'/api/admin/documents/' + d.id} target="_blank" rel="noreferrer">
          {d.originalName || t('Документ', 'Document')} ↗
        </a>
      ))}
    </div>
  )
}

export default function Admin({ users = false, vehicles = false }) {
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const action = useAction()
  const { data, error, loading } = useApi(
    'admin/' +
      (users ? 'users' : vehicles ? 'vehicles' : 'queue') +
      '?page=' +
      page +
      '&search=' +
      encodeURIComponent(query),
    action.version,
  )
  function reason(path, key, details) {
    const text = window.prompt(t('Вкажіть причину', 'Provide a reason'))
    if (text?.trim()) action.post(path, { ...details, [key]: text })
  }
  return (
    <div className="stack">
      {users && (
        <form
          className="tools"
          onSubmit={(e) => {
            e.preventDefault()
            setPage(1)
            setQuery(e.target.elements.search.value)
          }}
        >
          <input
            name="search"
            aria-label={t('Ім’я або email', 'Name or email')}
            placeholder={t('Ім’я або email', 'Name or email')}
          />
          <Button>{t('Пошук', 'Search')}</Button>
        </form>
      )}
      {loading && <p>{t('Завантаження…', 'Loading…')}</p>}
      {(action.error || error) && <p role="alert">{action.error || t('Дані недоступні', 'Data unavailable')}</p>}
      {data?.items.length === 0 && <p>{t('Записів немає', 'No entries')}</p>}
      {data?.items.map((item) =>
        vehicles ? (
          <article className="panel" key={item.id}>
            <h3>
              {item.brand} {item.model}
            </h3>
            <Button
              disabled={action.busy}
              onClick={() =>
                item.isBlocked
                  ? action.post('admin/vehicles/' + item.id + '/unblock')
                  : reason('admin/vehicles/' + item.id + '/block', 'reason')
              }
            >
              {item.isBlocked ? t('Розблокувати', 'Unblock') : t('Заблокувати', 'Block')}
            </Button>
          </article>
        ) : users ? (
          <article className="panel" key={item.id}>
            <h3>{item.fullName || item.email}</h3>
            <p>
              {item.email} · {item.role}
            </p>
            <Button
              variant="secondary"
              disabled={action.busy}
              onClick={() =>
                reason('admin/users/' + item.id + '/blacklist', 'reason', { blocked: !item.isBlacklisted })
              }
            >
              {item.isBlacklisted ? t('Розблокувати', 'Unblock') : t('Заблокувати', 'Block')}
            </Button>
          </article>
        ) : (
          <article className="panel" key={item.id}>
            <h3>
              {item.brand} {item.model} · {item.ownerName}
            </h3>
            <p>
              {item.rangeKm}
              {t(' км · ', ' km · ')}
              {item.powerWatts}
              {t(' Вт · ', ' W · ')}
              {item.photosCount}
              {t(' фото · ', ' photos · ')}
              {item.documentsCount}
              {t(' документів', ' documents')}
            </p>
            <div className="tools">
              {item.photos.map((url) => (
                <a key={url} href={url} target="_blank" rel="noreferrer">
                  <img width="120" src={url} alt={item.model} />
                </a>
              ))}
            </div>
            <Evidence id={item.id} />
            <div className="tools">
              <Button
                disabled={action.busy}
                onClick={() => action.post('admin/vehicles/' + item.id + '/approve')}
              >
                {t('Схвалити', 'Approve')}
              </Button>
              <Button
                variant="secondary"
                disabled={action.busy}
                onClick={() => reason('admin/vehicles/' + item.id + '/reject', 'comment')}
              >
                {t('Відхилити', 'Reject')}
              </Button>
            </div>
          </article>
        ),
      )}
      <div className="tools">
        {page > 1 && <Button onClick={() => setPage(page - 1)}>{t('Назад', 'Previous')}</Button>}
        {page < data?.pages && <Button onClick={() => setPage(page + 1)}>{t('Далі', 'Next')}</Button>}
      </div>
    </div>
  )
}
