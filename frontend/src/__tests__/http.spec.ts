import { afterEach, describe, expect, it, vi } from 'vitest'
import { request, setOnUnauthorized } from '@/api/http'
import { clearToken, setToken } from '@/api/token'

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function sentHeaders(fetchMock: ReturnType<typeof vi.fn>): Record<string, string> {
  return (fetchMock.mock.calls[0][1] as RequestInit).headers as Record<string, string>
}

describe('request', () => {
  afterEach(() => {
    clearToken()
    vi.unstubAllGlobals()
  })

  it('sends the saved token in the Authorization header', async () => {
    setToken('abc')
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({}))
    vi.stubGlobal('fetch', fetchMock)
    await request('/orders')
    expect(sentHeaders(fetchMock).Authorization).toBe('Bearer abc')
  })

  it('sends no Authorization header when logged out', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({}))
    vi.stubGlobal('fetch', fetchMock)
    await request('/menu-items')
    expect(sentHeaders(fetchMock).Authorization).toBeUndefined()
  })

  it('uses the message from the server error body', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ message: 'Wrong email or password.' }, 401)),
    )
    await expect(request('/auth/login')).rejects.toThrow('Wrong email or password.')
  })

  it('calls the unauthorized handler on a 401 when a token was sent', async () => {
    setToken('old')
    const handler = vi.fn()
    setOnUnauthorized(handler)
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ message: 'Invalid or expired token.' }, 401)),
    )
    await expect(request('/orders')).rejects.toThrow()
    expect(handler).toHaveBeenCalledOnce()
  })
})
