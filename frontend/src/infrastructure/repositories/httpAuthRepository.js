import { createUser } from '../../domain/entities/user'
import { mapUserDto } from '../mappers/apiMappers'

export function makeHttpAuthRepository({ http }) {
  return {
    async getCurrentUser() {
      try {
        const dto = await http.getJson('/api/auth/me')
        return dto ? createUser(mapUserDto(dto)) : null
      } catch (error) {
        if (error.status === 401 || error.status === 403) return null // не увійшли
        throw error
      }
    },

    async signInWithGoogle(idToken) {
      const { user } = await http.postJson('/api/auth/google', { idToken, session: 'cookie' })
      return createUser(mapUserDto(user))
    },

    async signOut() {
      await http.postJson('/api/auth/logout', {})
    },
  }
}
