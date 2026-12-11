import { useContext } from 'react'
import { AuthModalContext } from '../context/AuthModalContext'

export function useAuthModal() {
  const ctx = useContext(AuthModalContext)
  if (!ctx) throw new Error('useAuthModal потрібно використовувати всередині AuthModalProvider')
  return ctx
}
