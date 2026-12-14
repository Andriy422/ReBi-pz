// INFRASTRUCTURE: обгортка «спробуй API, а якщо не вийшло — тестові дані».
// Усі методи репозиторію primary повторюються у fallback з тими ж аргументами.
export function withFallback(primary, fallback, { onFallback } = {}) {
  const wrapped = {}
  for (const key of Object.keys(primary)) {
    wrapped[key] = async (...args) => {
      try {
        return await primary[key](...args)
      } catch (error) {
        if (onFallback) onFallback(key, error)
        return fallback[key](...args)
      }
    }
  }
  return wrapped
}
