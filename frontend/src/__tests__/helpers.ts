import { vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory } from 'vue-router'
import App from '@/App.vue'
import { makeRouter } from '@/router'
import type { MenuItem, Page } from '@/types'

export interface Call {
  method: string
  path: string // with the query string
  body: unknown
  headers: Record<string, string>
}

type Handler = unknown | ((call: Call) => unknown)
export type Routes = Record<string, Handler> // keys look like "GET /menu-items"

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

// Replaces fetch with a fake that answers from the routes below and records every call.
// A key without a query string ("GET /menu-items") matches any query.
export function mockFetch(routes: Routes): Call[] {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string | URL | Request, init: RequestInit = {}) => {
      const url = new URL(String(input))
      const method = init.method ?? 'GET'
      const call: Call = {
        method,
        path: url.pathname + url.search,
        body: init.body ? JSON.parse(String(init.body)) : undefined,
        headers: (init.headers ?? {}) as Record<string, string>,
      }
      calls.push(call)
      const exact = `${method} ${call.path}`
      const loose = `${method} ${url.pathname}`
      const key = exact in routes ? exact : loose in routes ? loose : undefined
      if (key === undefined) {
        return json({ statusCode: 404, message: `No mock for ${exact}`, error: 'Not Found' }, 404)
      }
      const handler = routes[key]
      const result = typeof handler === 'function' ? handler(call) : handler
      return result instanceof Response ? result : json(result)
    }),
  )
  return calls
}

// The whole app (router, store, pages) on an in-memory history, like a user would see it
export async function mountApp(path: string) {
  const pinia = createPinia()
  setActivePinia(pinia) // the router guard uses the store before the app is mounted
  const router = makeRouter(createMemoryHistory())
  await router.push(path)
  await router.isReady()
  const wrapper = mount(App, { global: { plugins: [pinia, router] } })
  await flushPromises()
  return { wrapper, router }
}

export function menuItem(id: number, name: string, price: number, categoryId = 2): MenuItem {
  return { id, name, description: `${name} description`, price, categoryId, isAvailable: true }
}

export function pageOf<T>(items: T[], total = items.length, page = 1, pageSize = 6): Page<T> {
  return { items, total, page, pageSize }
}

// Pretend Sokha is logged in, before the app starts
export function loginAsCustomer() {
  localStorage.setItem('table-ticket-token', 'test-token')
  localStorage.setItem(
    'table-ticket-user',
    JSON.stringify({ id: 1, name: 'Sokha', email: 'sokha@example.com', role: 'customer' }),
  )
}
