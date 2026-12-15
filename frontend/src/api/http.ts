const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001'
const TOKEN_KEY = 'table-ticket-access-token'
let accessToken: string | null = (() => {
  try { return localStorage.getItem(TOKEN_KEY) } catch { return null }
})()

export function getAccessToken() { return accessToken }

export function setAccessToken(token: string | null) {
  accessToken = token
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch { /* Keep the in-memory token for this tab if storage is blocked. */ }
}

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); this.name = 'ApiError' }
}

export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response
  const headers = new Headers(init.headers)
  if (!headers.has('Content-Type') && init.body) headers.set('Content-Type', 'application/json')
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  try { res = await fetch(BASE_URL + path, { ...init, headers }) }
  catch { throw new ApiError(0, 'Cannot reach the server. Is it running?') }
  if (!res.ok) {
    let message = `Request failed: ${res.status} ${res.statusText}`
    try { const body = await res.json(); if (body.message) message = Array.isArray(body.message) ? body.message.join(', ') : body.message } catch { /* use status message */ }
    if (res.status === 401) setAccessToken(null)
    throw new ApiError(res.status, message)
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}
