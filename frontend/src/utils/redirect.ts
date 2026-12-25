import type { Role } from '@/types'

// Where to go after login or register: back to the page the guard interrupted,
// otherwise the page that fits the role.
export function landingPath(role: Role, redirect: unknown): string {
  if (typeof redirect === 'string' && redirect.startsWith('/')) return redirect
  return role === 'customer' ? '/menu' : '/chef'
}
