import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { t } from '../../../language'
import { useApi } from '../../hooks/useApi'
import { formatDateTime } from '../../utils/datetime'
import ChatThread from './ChatThread'

function Inbox({ select, close }) {
  const { data, error, loading } = useApi('chats', 0, 8000)
  if (loading) return <p>{t('Завантаження…', 'Loading…')}</p>
  if (error) return <p role="alert">{t('Не вдалося отримати чати. Повторюємо спробу…', 'Could not load chats. Retrying…')}</p>
  if (!data.length) return (
    <div className="chat-empty">
      <strong>{t('Поки що немає чатів', 'No chats yet')}</strong>
      <p>{t('Після заявки на оренду тут з’явиться чат між власником і орендарем.',
        'A chat opens for the owner and renter when a booking is requested.')}</p>
      <Link onClick={close} className="thread-link" to="/catalog">{t('До каталогу', 'Browse listings')} →</Link>
    </div>
  )
  return (
    <div className="chat-list">
      {data.map((chat) => (
        <button key={chat.id} onClick={() => select(chat)} type="button">
          <strong>{chat.name || 'ReBi'}</strong>
          <small>{formatDateTime(chat.updatedAt)}</small>
          <span>{chat.vehicle} · №{chat.id}</span>
          <span className="chat-preview">{chat.mine && t('Ви · ', 'You · ')}{chat.body || t('Розпочати чат', 'Start chat')}</span>
          {chat.unread > 0 && <b>{chat.unread}</b>}
        </button>
      ))}
    </div>
  )
}

function ChatDialog({ close }) {
  const dialog = useRef(null)
  const [chat, select] = useState(null)
  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])
  return createPortal(
    <dialog ref={dialog} className="chat-dialog" aria-labelledby="chat-title"
      onCancel={close} onClick={(e) => { if (e.target === dialog.current) close() }}>
      <div className="chat-panel">
        <div className="chat-heading">
          {chat && <button type="button" aria-label={t('Усі чати', 'All chats')} onClick={() => select(null)}>←</button>}
          <h2 id="chat-title">{chat ? chat.name || 'ReBi' : t('Повідомлення', 'Messages')}</h2>
          <button type="button" aria-label={t('Закрити чат', 'Close chat')} onClick={close}>×</button>
        </div>
        {chat ? (
          <>
            <Link onClick={close} className="thread-link" to={'/booking/' + chat.id}>{chat.vehicle} · №{chat.id} ↗</Link>
            <ChatThread key={chat.id} id={chat.id} name={chat.name || 'ReBi'} />
          </>
        ) : <Inbox select={select} close={close} />}
      </div>
    </dialog>, document.body,
  )
}

export default function ChatButton({ closeMenu }) {
  const [open, setOpen] = useState(false)
  const [version, refresh] = useState(0)
  const { data } = useApi('chats/unread', version, 15000)
  useEffect(() => {
    const update = () => refresh((n) => n + 1)
    window.addEventListener('rebi:read', update)
    return () => window.removeEventListener('rebi:read', update)
  }, [])
  const count = data?.count || 0
  return (
    <>
      <button className="chat-trigger" type="button" aria-haspopup="dialog" aria-expanded={open}
        aria-label={t('Чат, непрочитаних ', 'Chat, unread ') + count} title={t('Чат', 'Chat')}
        onClick={() => { closeMenu(); setOpen(true) }}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 11.5a9 9 0 0 1-12.7 8.2L3 21l1.4-5.1A9 9 0 1 1 21 11.5Z" />
          <path d="M8 10h8m-8 4h5" />
        </svg>
        {count > 0 && <b>{count > 99 ? '99+' : count}</b>}
      </button>
      {open && <ChatDialog close={() => setOpen(false)} />}
    </>
  )
}
