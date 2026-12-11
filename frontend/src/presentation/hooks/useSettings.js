import { useCallback, useEffect, useState } from 'react'
import { container } from '../../di/container'

export function useSettings() {
  const [state, setState] = useState({ settings: null, loading: true })

  useEffect(() => {
    let cancelled = false
    container.getSettings().then((settings) => {
      if (!cancelled) setState({ settings, loading: false })
    })
    return () => {
      cancelled = true
    }
  }, [])

  const save = useCallback(async (patch) => {
    const settings = await container.saveSettings(patch)
    setState({ settings, loading: false })
  }, [])

  return { ...state, save }
}
