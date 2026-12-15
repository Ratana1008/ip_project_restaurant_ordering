import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { Role, User } from '@/types'
import { currentUser, loginRequest, registerRequest } from '@/api/users'
import { getAccessToken, setAccessToken } from '@/api/http'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<User | null>(null)
  const token = ref<string | null>(null)
  const initialized = ref(false)
  const isLoggedIn = computed(() => user.value !== null && token.value !== null)
  const role = computed<Role | null>(() => user.value?.role ?? null)

  async function restoreSession() {
    if (initialized.value) return
    // The HTTP module owns token persistence and attaches it to every request.
    try {
      const saved = getAccessToken()
      if (saved) {
        token.value = saved
        user.value = await currentUser()
      }
    } catch { logout() }
    finally { initialized.value = true }
  }

  async function login(email: string, password: string) {
    const result = await loginRequest(email.trim().toLowerCase(), password)
    setAccessToken(result.accessToken)
    token.value = result.accessToken
    user.value = result.user
    initialized.value = true
  }

  async function register(name: string, email: string, password: string) {
    const result = await registerRequest(name, email, password)
    setAccessToken(result.accessToken)
    token.value = result.accessToken
    user.value = result.user
    initialized.value = true
  }

  function logout() {
    setAccessToken(null)
    token.value = null
    user.value = null
    initialized.value = true
  }

  return { user, token, initialized, isLoggedIn, role, restoreSession, login, register, logout }
})
