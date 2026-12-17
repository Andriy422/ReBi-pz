import { claimGuestDraft } from '../../infrastructure/listingDraft'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { postJson } from '../../infrastructure/http/httpClient'
import { mapUserDto } from '../../infrastructure/mappers/apiMappers'
import { AuthContext } from './AuthContext'
import { container } from '../../di/container'

export function AuthProvider({ children }) {
  const [state, setState] = useState({ user: null, loading: true })

  const revision = useRef(0)
  useEffect(() => {
    let active = true
    async function refresh() {
      const current = ++revision.current
      try {
        const user = await container.getCurrentUser()
        if (active && revision.current === current) setState({ user, loading: false })
      } catch {
        if (active && revision.current === current) setState((prev) => ({ ...prev, loading: false }))
      }
    }
    refresh()
    window.addEventListener('focus', refresh)
    return () => {
      active = false
      window.removeEventListener('focus', refresh)
    }
  }, [])

  const signIn = useCallback(async (idToken) => {
    const user = await container.signInWithGoogle(idToken)
    claimGuestDraft(user.id)
    revision.current++
    setState({ user, loading: false })
    return user
  }, [])

  const signOut = useCallback(async () => {
    await container.signOut()
    revision.current++
    window.google?.accounts?.id?.disableAutoSelect()
    setState({ user: null, loading: false })
  }, [])

  const saveProfile = useCallback(async (fields, signal) => {
    const dto = await postJson(fields ? '/api/auth/profile' : '/api/auth/landlord', fields || {}, signal)
    revision.current++
    setState({ user: mapUserDto(dto), loading: false })
  }, [])
  const value = useMemo(() => ({ ...state, signIn, signOut, saveProfile }), [state, signIn, signOut, saveProfile])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
