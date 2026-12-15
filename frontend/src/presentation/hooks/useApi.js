import { useState } from 'react'
import { getJson, postJson } from '../../infrastructure/http/httpClient'
import { useAsyncData } from './useAsyncData'
import { useAuth } from './useAuth'

export function useApi(path, version = 0, refreshMs = 0) {
  const { user } = useAuth()
  return useAsyncData(
    () => (path ? getJson('/api/' + path) : Promise.resolve(null)),
    JSON.stringify([path, user?.id, version]),
    refreshMs,
  )
}

export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  async function run(action) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const result = await action()
      setVersion((n) => n + 1)
      return result
    } catch (err) {
      setError(err.status ? err.message : 'Не вдалося виконати дію. Перевірте з’єднання.')
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, version, run, post: (path, data = {}) => run(() => postJson('/api/' + path, data)) }
}
