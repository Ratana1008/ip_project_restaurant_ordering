import { request } from './http'
import type { User } from '@/types'
export interface AuthResponse { accessToken: string; tokenType: 'Bearer'; user: User }
export function loginRequest(email: string, password: string) {
  return request<AuthResponse>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })
}
export function registerRequest(name: string, email: string, password: string) {
  return request<AuthResponse>('/auth/register', { method: 'POST', body: JSON.stringify({ name, email, password }) })
}
export function currentUser() { return request<User>('/auth/me') }
