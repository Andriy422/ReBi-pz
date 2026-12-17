import { rateLabel } from '../../../domain/catalog/rates'
import { t } from '../../../language'
import { useState } from 'react'
import Button from '../Button'
import { useApi, useAction } from '../../hooks/useApi'
import { Reservations } from './Reservations'
import { HttpError } from '../../../infrastructure/http/httpClient'

function Upload({ base, action, document = false }) {
  const [success, setSuccess] = useState(false)
  async function submit(e) {
    e.preventDefault()
    const form = e.currentTarget
    const data = new FormData(form)
    setSuccess(false)
    await action.run(async () => {
      const res = await fetch('/api/' + base + (document ? '/documents' : '/photos'), {
        method: 'POST',
        body: data,
        headers: { 'X-ReBi': 'upload' },
      })
      if (!res.ok)
        throw new HttpError(
          res.status,
          (await res.json().catch(() => null))?.error ||
            t('Перевірте формат і розмір файлу', 'Check the file format and size'),
        )
      form.reset()
      setSuccess(true)
    })
  }
  return (
    <form className="tools" onSubmit={submit}>
      {document && (
        <select name="docType" aria-label={t('Тип документа', 'Document type')}>
          <option value="registration">{t('Техпаспорт', 'Registration')}</option>
          <option value="purchase_receipt">{t('Чек придбання', 'Purchase receipt')}</option>
        </select>
      )}
      {!document && (
        <label className="acc-switch">
          <input type="checkbox" name="frames" />
          {t('Кадри для огляду 360°', '360° frames')}
        </label>
      )}
      <input
        type="file"
        name={document ? 'file' : 'photos'}
        aria-label={document ? t('Документ', 'Document') : t('Фото', 'Photos')}
        required
        multiple={!document}
        accept={document ? '.pdf,.png,.jpg,.jpeg,.webp' : '.png,.jpg,.jpeg,.webp'}
      />
      <Button variant="secondary" disabled={action.busy}>
        {document ? t('Додати документ', 'Upload document') : t('Додати фото', 'Upload photos')}
      </Button>
      {success && <small role="status">{t('Завантажено', 'Uploaded')}</small>}
    </form>
  )
}

export default function Fleet() {
  const action = useAction()
  const [confirmId, setConfirmId] = useState(null)
  const [deleted, setDeleted] = useState('')
  const vehicles = useApi('landlord/vehicles', action.version, 15000)
  const stats = useApi('landlord/analytics', action.version)

  return (
    <div className="stack">
      {stats.data && (
        <p>
          {t('За останні 30 днів завершено оренд · ', 'Rentals completed in the last 30 days · ')}
          {stats.data.rentalsCount}
          {t(' на суму ', ' totaling ')}
          {stats.data.rentalIncome}
          {t(' грн', ' UAH')}
        </p>
      )}
      <Button to="/list">{t('+ Додати транспорт', '+ List a vehicle')}</Button>
      {deleted && <p role="status">{t('Оголошення видалено', 'Listing deleted')} · {deleted}</p>}
      {vehicles.loading && <p>{t('Завантаження…', 'Loading…')}</p>}
      {(action.error || vehicles.error) && (
        <p role="alert">{action.error || t('Не вдалося завантажити транспорт', 'Unable to load vehicles')}</p>
      )}
      {vehicles.data?.map((v) => {
        const base = 'landlord/vehicles/' + v.id
        const hasBookings = v.reservations.length > 0
        return (
          <article className="panel" key={v.id}>
            {v.coverUrl && <img className="fleet-cover" src={v.coverUrl} alt={v.model} />}
            <h3>
              {v.brand} {v.model} · {rateLabel(v, true)}
            </h3>
            <p>
              {v.isBlocked
                ? t('Заблоковано', 'Blocked')
                : {
                    published: t('Опубліковано', 'Published'),
                    pending: t('На модерації', 'Pending approval'),
                    approved: t('Схвалено', 'Approved'),
                    rejected: t('Відхилено', 'Rejected'),
                  }[v.moderationStatus]}{' '}
              {v.moderationComment}
            </p>
            <div className="tools">
              {['approved', 'published'].includes(v.moderationStatus) &&
                !v.isBlocked &&
                v.status !== 'maintenance' && (
                  <Button to={'/catalog/' + v.id}>{t('Відкрити оголошення', 'Open listing')}</Button>
                )}
              <Button variant="secondary" to={'/list?edit=' + v.id}>
                {t('Редагувати', 'Edit')}
              </Button>
              <Button
                variant="secondary"
                disabled={action.busy}
                onClick={() =>
                  action.post(base + '/status', { status: v.status === 'maintenance' ? 'free' : 'maintenance' })
                }
              >
                {v.status === 'maintenance'
                  ? t('Повернути в прокат', 'Return to service')
                  : t('Приховати оголошення', 'Pause listing')}
              </Button>
              <Button
                variant="danger"
                disabled={action.busy || hasBookings || confirmId === v.id}
                onClick={() => {
                  setDeleted('')
                  setConfirmId(v.id)
                }}
              >
                {t('Видалити оголошення', 'Delete listing')}
              </Button>
            </div>
            {hasBookings ? (
              <p>{t('Для видалення спочатку завершіть оренду або скасуйте бронювання.',
                'Complete the rental or cancel open bookings before deleting this listing.')}</p>
            ) : confirmId === v.id && (
              <div role="group" aria-label={t('Підтвердження видалення', 'Confirm deletion')}>
                <p>
                  {t('Видалити оголошення', 'Delete listing')} «{v.brand} {v.model}»?{' '}
                  {t('Відновити його буде неможливо. Історія оренд збережеться.',
                    'This cannot be undone. Rental history will be preserved.')}
                </p>
                <div className="tools">
                  <Button variant="secondary" disabled={action.busy} onClick={() => setConfirmId(null)}>
                    {t('Скасувати', 'Cancel')}
                  </Button>
                  <Button variant="danger" disabled={action.busy} onClick={async () => {
                    const result = await action.post(base + '/status', { status: 'retired' })
                    if (result) {
                      setDeleted(v.brand + ' ' + v.model)
                      setConfirmId(null)
                    }
                  }}>
                    {t('Так, видалити', 'Yes, delete')}
                  </Button>
                </div>
              </div>
            )}
            <Reservations items={v.reservations} action={action} />
            <details>
              <summary>
                {t('Фото та додаткові документи (необов’язково)', 'Photos and optional documents')}
              </summary>
              <Upload base={base} action={action} />
              <Upload base={base} action={action} document />
            </details>
          </article>
        )
      })}
    </div>
  )
}
