// INFRASTRUCTURE: налаштування в localStorage (пізніше — API профілю).
const KEY = 'rebi.settings'
const defaults = { emailNotifications: true }

export function makeLocalSettingsRepository() {
  const read = () => {
    try {
      return { ...defaults, ...(JSON.parse(localStorage.getItem(KEY)) ?? {}) }
    } catch {
      return { ...defaults }
    }
  }

  return {
    async get() {
      return read()
    },
    async save(patch) {
      const next = { ...read(), ...patch }
      localStorage.setItem(KEY, JSON.stringify(next))
      return next
    },
  }
}
