import { useEffect, useState } from 'react'

// Універсальний хук завантаження даних: { data, loading, error }.
// key змінюється -> дані завантажуються знову.
export function useAsyncData(load, key = 'default') {
  const [state, setState] = useState({ key: null, data: null, error: null })

  useEffect(() => {
    let cancelled = false
    load()
      .then((data) => {
        if (!cancelled) setState({ key, data, error: null })
      })
      .catch((error) => {
        if (!cancelled) setState({ key, data: null, error })
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const loading = state.key !== key
  return { data: loading ? null : state.data, loading, error: loading ? null : state.error }
}
