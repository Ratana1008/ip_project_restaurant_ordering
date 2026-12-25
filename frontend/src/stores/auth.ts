import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { AuthResponse, Role, User } from '@/types'
import * as authApi from '@/api/auth'
import { clearToken, getToken, setToken } from '@/api/token'

const USER_KEY = 'table-ticket-user'

function readSavedUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_KEY)
    return raw ? (JSON.parse(raw) as User) : null
  } catch {
    return null
  }
}

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(getToken())
  const user = ref<User | null>(token.value ? readSavedUser() : null)

  const isLoggedIn = computed(() => token.value !== null && user.value !== null)
  // Only for the UI (which links to show). The server checks the real role on every request.
  const role = computed<Role | null>(() => (isLoggedIn.value ? (user.value?.role ?? null) : null))

  function startSession(res: AuthResponse) {
    token.value = res.accessToken
    user.value = res.user
    setToken(res.accessToken)
    try {
      localStorage.setItem(USER_KEY, JSON.stringify(res.user))
    } catch {
      // ignore
    }
  }

  async function login(email: string, password: string): Promise<void> {
    startSession(await authApi.login(email.trim().toLowerCase(), password))
  }

  async function register(name: string, email: string, password: string): Promise<void> {
    startSession(await authApi.register(name.trim(), email.trim().toLowerCase(), password))
  }

  function logout() {
    token.value = null
    user.value = null
    clearToken()
    try {
      localStorage.removeItem(USER_KEY)
    } catch {
      // ignore
    }
  }

  return { user, isLoggedIn, role, login, register, logout }
})
