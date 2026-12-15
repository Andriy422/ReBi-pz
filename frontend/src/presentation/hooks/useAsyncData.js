import { useEffect, useState } from 'react'

// Універсальний хук завантаження даних: { data, loading, error }.
// key змінюється -> дані завантажуються знову.
export function useAsyncData(load, key = 'default', refreshMs = 0) {
  const [state, setState] = useState({ key: null, data: null, error: null })

  useEffect(() => {
    let cancelled = false
    let pending = false
    async function refresh() {
      if (pending) return
      pending = true
      try {
        const data = await load()
        if (!cancelled) setState({ key, data, error: null })
      } catch (error) {
        if (!cancelled) setState({ key, data: null, error })
      } finally {
        pending = false
      }
    }
    refresh()
    const timer =
      refreshMs &&
      setInterval(() => {
        if (!document.hidden) refresh()
      }, refreshMs)
    if (refreshMs) window.addEventListener('focus', refresh)
    return () => {
      cancelled = true
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, refreshMs])

  const loading = state.key !== key
  return { data: loading ? null : state.data, loading, error: loading ? null : state.error }
}
