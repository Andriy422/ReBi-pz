import { useCallback, useEffect, useState } from 'react'
import { container } from '../../di/container'

export function useCookieConsent() {
  const [state, setState] = useState({ loaded: false, choice: null })

  useEffect(() => {
    let cancelled = false
    container.getCookieConsent().then((choice) => {
      if (!cancelled) setState({ loaded: true, choice })
    })
    return () => {
      cancelled = true
    }
  }, [])

  const save = useCallback(async (choice) => {
    await container.setCookieConsent(choice)
    setState({ loaded: true, choice })
  }, [])

  return { ...state, save }
}
