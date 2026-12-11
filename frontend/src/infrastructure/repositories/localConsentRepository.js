// INFRASTRUCTURE: вибір щодо cookie ('all' | 'necessary' | null) у localStorage.
const KEY = 'rebi.cookieConsent'

export function makeLocalConsentRepository() {
  return {
    async get() {
      try {
        return localStorage.getItem(KEY)
      } catch {
        return null
      }
    },
    async set(choice) {
      localStorage.setItem(KEY, choice)
      return choice
    },
  }
}
