import { useEffect, useRef, useState } from 'react'
import { t } from '../../../language'
import { getJson, postJson } from '../../../infrastructure/http/httpClient'
import { formatDateTime } from '../../utils/datetime'
import Button from '../Button'
import './Chat.css'

function merge(previous, incoming) {
  const byId = new Map(previous.map((item) => [item.id, item]))
  for (const item of incoming) {
    byId.set(item.id, { ...item, read: item.read || byId.get(item.id)?.read })
  }
  return [...byId.values()].sort((a, b) => b.id - a.id)
}

export default function ChatThread({ id, name }) {
  const url = '/api/bookings/' + id + '/messages'
  const [messages, setMessages] = useState([])
  const [canSend, setCanSend] = useState(null)
  const [more, setMore] = useState(false)
  const [fetching, setFetching] = useState(false)
  const [offline, setOffline] = useState(false)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const request = useRef(null)
  const log = useRef(null)

  useEffect(() => {
    let active = true
    let pending = false
    let first = true
    async function refresh() {
      if (pending || document.hidden) return
      pending = true
      try {
        const data = await getJson(url)
        if (!active) return
        if (first) setMore(data.messages.length === 100)
        first = false
        setMessages((prev) => merge(prev, data.messages))
        setCanSend(data.canSend)
        setOffline(false)
      } catch {
        if (active) setOffline(true)
      } finally {
        pending = false
      }
    }
    refresh()
    const timer = setInterval(refresh, 5000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      active = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [url])

  useEffect(() => {
    const observer = new IntersectionObserver(async (entries) => {
      if (document.hidden || (document.querySelector('dialog[open]') && !log.current?.closest('dialog[open]'))) return
      const ids = entries.filter((e) => e.isIntersecting).map((e) => Number(e.target.dataset.unread))
      if (!ids.length) return
      try {
        await postJson(url + '/read', { ids })
        setMessages((prev) => prev.map((m) => ids.includes(m.id) ? { ...m, read: true } : m))
        window.dispatchEvent(new Event('rebi:read'))
      } catch {
        // Retry visible messages on the next refresh.
      }
    })
    log.current.querySelectorAll('[data-unread]').forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [messages, url])

  async function older() {
    setFetching(true)
    setError('')
    try {
      const data = await getJson(url + '?before=' + messages.at(-1).id)
      setMessages((prev) => merge(prev, data.messages))
      setMore(data.messages.length === 100)
    } catch {
      setError(t('Не вдалося завантажити історію.', 'Could not load history.'))
    } finally {
      setFetching(false)
    }
  }

  async function send(e) {
    e.preventDefault()
    const body = draft.trim()
    if (!body || sending || !canSend) return
    setSending(true)
    setError('')
    try {
      if (request.current?.body !== body) request.current = { body, clientId: crypto.randomUUID?.() }
      const message = await postJson(url, request.current)
      request.current = null
      setMessages((prev) => merge(prev, [message]))
      setDraft('')
      log.current?.scrollTo(0, 0)
    } catch {
      setError(t('Не вдалося надіслати. Спробуйте ще раз.', 'Could not send. Try again.'))
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="chat-thread">
      {offline && <small role="alert">{t('Чат недоступний. Повторюємо спробу…', 'Chat unavailable. Retrying…')}</small>}
      {canSend === null && !offline && <p>{t('Завантаження…', 'Loading…')}</p>}
      {canSend && !messages.length && <p>{t('Домовтеся про місце й час зустрічі.', 'Arrange a meeting time and place.')}</p>}
      <div ref={log} className="thread-log" role="log" aria-label={t('Листування', 'Messages')}>
        {messages.map((m) => (
          <div key={m.id} className={m.mine ? 'bubble mine' : 'bubble'}
            data-unread={!m.mine && !m.read ? m.id : undefined}>
            <p>{m.body}</p>
            <small>{m.mine ? t('Ви', 'You') : name} · {formatDateTime(m.sentAt)}</small>
          </div>
        ))}
        {more && <button type="button" disabled={fetching} onClick={older}>
          {t('Попередні повідомлення', 'Earlier messages')}
        </button>}
      </div>
      {canSend === false && <small>{t('Листування закрито для нових повідомлень.', 'This conversation is read-only.')}</small>}
      {canSend && (
        <form onSubmit={send} className="chat-compose">
          <textarea rows={2} maxLength={1500} value={draft} readOnly={sending}
            aria-label={t('Повідомлення', 'Message')} placeholder={t('Напишіть повідомлення…', 'Write a message…')}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                e.currentTarget.form.requestSubmit()
              }
            }} />
          <Button type="submit" disabled={sending || !draft.trim()}>{t('Надіслати', 'Send')}</Button>
        </form>
      )}
      {error && <small role="alert">{error}</small>}
    </div>
  )
}
