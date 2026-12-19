import { t } from '../../../language'
import { useState } from 'react'
import Button from '../Button'
import { useAction, useApi } from '../../hooks/useApi'

export default function Articles() {
  const [selected, select] = useState(null)
  const action = useAction()
  const { data, error } = useApi('admin/articles', action.version)
  async function save(e) {
    e.preventDefault()
    const form = e.currentTarget
    const item = Object.fromEntries(new FormData(form))
    item.visible = !!item.visible
    item.body = item.body.split(/\n+/).filter((p) => p.trim())
    if (await action.post('admin/articles', item)) {
      form.reset()
      select(null)
    }
  }
  return (
    <div className="stack">
      <form className="panel" key={selected?.slug || 'new'} onSubmit={save}>
        <label>
          {t('Заголовок', 'Title')}
          <input name="title" required defaultValue={selected?.title} />
        </label>
        <label>
          {t('Адреса статті', 'Article slug')}
          <input
            name="slug"
            pattern="[a-z0-9\-]+"
            required
            readOnly={!!selected}
            placeholder="lviv-bike"
            defaultValue={selected?.slug}
          />
        </label>
        <label>
          {t('Короткий опис', 'Short description')}
          <input required name="excerpt" maxLength={400} defaultValue={selected?.excerpt} />
        </label>
        <label>
          {t('Стаття', 'Article')}
          <small>## H2 · ### H3 · - {t('пункт', 'item')} · [ReBi](/catalog) · ![ReBi](/rebi.png)</small>
          <textarea name="body"  required defaultValue={selected?.body.join('\n')} />
        </label>
        <label className="acc-switch">
          <input name="visible" type="checkbox" defaultChecked={selected?.visible} />
          {t('Опублікувати', 'Publish')}
        </label>
        <Button disabled={action.busy}>{t('Зберегти', 'Save')}</Button>
        {selected && (
          <Button type="button" variant="secondary" onClick={() => select(null)}>
            {t('Скасувати', 'Cancel')}
          </Button>
        )}
        {(action.error || error) && (
          <p role="alert">{action.error || t('Статті недоступні', 'Articles unavailable')}</p>
        )}
      </form>
      {data?.map((a) => (
        <Button variant="secondary" key={a.slug} onClick={() => select(a)}>
          {a.title} · {a.visible ? t('Опубліковано', 'Published') : t('Чернетка', 'Draft')}
        </Button>
      ))}
    </div>
  )
}
