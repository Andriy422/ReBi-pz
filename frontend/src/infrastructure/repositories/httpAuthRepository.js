// INFRASTRUCTURE: вхід через бекенд (Google OAuth з перенаправленням).
// Контракт: GET /api/auth/google, GET /api/auth/me, POST /api/auth/logout — див. docs/API-CONTRACT.md.
// Вмикається змінною VITE_AUTH_MODE=http. Поки бекенд не реалізував ці маршрути — використовується демо-вхід.
import { createUser } from '../../domain/entities/user'
import { mapUserDto } from '../mappers/apiMappers'

export function makeHttpAuthRepository({ http }) {
  return {
    async getCurrentUser() {
      try {
        const dto = await http.getJson('/api/auth/me')
        return dto ? createUser(mapUserDto(dto)) : null
      } catch (error) {
        if (error.status === 401) return null // не увійшли
        throw error
      }
    },

    async signInWithGoogle() {
      // Повне перенаправлення: бекенд веде користувача через Google і повертає на цю ж сторінку.
      const returnTo = window.location.pathname + window.location.search
      window.location.assign(`/api/auth/google?returnTo=${encodeURIComponent(returnTo)}`)
      return new Promise(() => {}) // сторінка перезавантажиться, тож проміс не завершується
    },

    async signOut() {
      await http.postJson('/api/auth/logout')
    },
  }
}
