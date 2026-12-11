import { useEffect } from 'react'
import Button from '../Button'
import './Account.css'

export default function ConfirmDialog({
  title,
  text,
  confirmLabel,
  cancelLabel = 'Ні, залишити',
  danger = false,
  busy = false,
  error = null,
  onConfirm,
  onCancel,
}) {
  // Escape закриває вікно
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onCancel()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onCancel])

  return (
    <div className="dialog__overlay" onClick={onCancel}>
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="dialog-title">{title}</h2>
        <p>{text}</p>
        {error && <p className="dialog__error">{error}</p>}
        <div className="dialog__actions">
          <Button type="button" variant="secondary" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button type="button" variant={danger ? 'danger' : 'primary'} onClick={onConfirm} disabled={busy}>
            {busy ? 'Зачекайте…' : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}
