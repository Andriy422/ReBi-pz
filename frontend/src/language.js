function preferredLanguage() {
  if (typeof window === 'undefined') return 'uk'
  try {
    return globalThis.localStorage?.getItem('rebi.language') === 'en' ? 'en' : 'uk'
  } catch {
    return 'uk'
  }
}
export const language = preferredLanguage()
if (typeof document !== 'undefined') document.documentElement.lang = language
export function changeLanguage(value) {
  localStorage.setItem('rebi.language', value)
  window.location.reload()
}

export const t = (uk, en) => (language === 'en' ? en : uk)
