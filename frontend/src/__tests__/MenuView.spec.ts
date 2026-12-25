import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import {
  json,
  loginAsCustomer,
  menuItem,
  mockFetch,
  mountApp,
  pageOf,
  type Routes,
} from './helpers'

// The Menu page is the most important page: browse, search, filter, page, add to the cart, order.
const items = [
  menuItem(1, 'Fresh spring rolls', 3.5, 1),
  menuItem(4, 'Fish amok', 7.5, 2),
  menuItem(5, 'Beef lok lak', 8, 2),
  menuItem(9, 'Iced coffee', 2.5, 3),
  menuItem(10, 'Fresh coconut', 2, 3),
  menuItem(12, 'Sticky rice with mango', 3.5, 4),
]
const categories = [
  { id: 1, name: 'Starters' },
  { id: 2, name: 'Mains' },
  { id: 3, name: 'Drinks' },
]
const order = {
  id: 9,
  userId: 1,
  status: 'pending',
  total: 7.5,
  createdAt: '2026-12-10T12:00:00.000Z',
  orderItems: [
    { id: 1, orderId: 9, menuItemId: 4, quantity: 1, unitPrice: 7.5, menuItem: { id: 4, name: 'Fish amok' } },
  ],
}

function routes(extra: Routes = {}): Routes {
  return {
    'GET /menu-items': pageOf(items, 13), // 13 items in total, 6 per page: 3 pages
    'GET /categories': pageOf(categories, 3, 1, 50),
    ...extra,
  }
}

const menuCalls = (calls: { path: string }[]) => calls.filter((c) => c.path.startsWith('/menu-items'))
const lastMenuPath = (calls: { path: string }[]) => menuCalls(calls).at(-1)?.path

describe('Menu page', () => {
  beforeEach(() => localStorage.clear())
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('shows the first page of the menu and a pager', async () => {
    const calls = mockFetch(routes())
    const { wrapper } = await mountApp('/menu')

    expect(menuCalls(calls)[0]?.path).toBe('/menu-items?page=1&pageSize=6')
    expect(wrapper.findAll('article.item-card')).toHaveLength(6)
    expect(wrapper.text()).toContain('Fish amok')
    expect(wrapper.text()).toContain('Page 1 of 3')
  })

  it('asks the server for a category when its chip is clicked', async () => {
    const calls = mockFetch(routes())
    const { wrapper } = await mountApp('/menu')

    const mains = wrapper.findAll('.chips button').find((b) => b.text() === 'Mains')
    await mains?.trigger('click')
    await flushPromises()

    expect(lastMenuPath(calls)).toBe('/menu-items?categoryId=2&page=1&pageSize=6')
  })

  it('searches once, after the customer stops typing', async () => {
    vi.useFakeTimers()
    const calls = mockFetch(routes())
    const { wrapper } = await mountApp('/menu')
    const before = menuCalls(calls).length

    const input = wrapper.find('input[type="search"]')
    await input.setValue('f')
    await input.setValue('fi')
    await input.setValue('fish')
    await vi.advanceTimersByTimeAsync(299)
    expect(menuCalls(calls)).toHaveLength(before) // still waiting

    await vi.advanceTimersByTimeAsync(1)
    await flushPromises()
    expect(menuCalls(calls)).toHaveLength(before + 1) // one request, not three
    expect(lastMenuPath(calls)).toBe('/menu-items?q=fish&page=1&pageSize=6')
  })

  it('goes to the next page with the pager', async () => {
    const calls = mockFetch(routes())
    const { wrapper } = await mountApp('/menu')

    await wrapper.findAll('.pager button')[1]?.trigger('click') // Next
    await flushPromises()

    expect(lastMenuPath(calls)).toBe('/menu-items?page=2&pageSize=6')
  })

  it('says so when nothing matches, and shows no pager', async () => {
    mockFetch(routes({ 'GET /menu-items': pageOf([], 0) }))
    const { wrapper } = await mountApp('/menu')

    expect(wrapper.text()).toContain('No items in this category.')
    expect(wrapper.find('.pager').exists()).toBe(false)
  })

  it('shows the error from the server and recovers with Try again', async () => {
    let healthy = false
    mockFetch(
      routes({
        'GET /menu-items': () =>
          healthy
            ? pageOf(items, 6)
            : json({ statusCode: 503, message: 'Database is down', error: 'Service Unavailable' }, 503),
      }),
    )
    const { wrapper } = await mountApp('/menu')
    expect(wrapper.find('[role="alert"]').text()).toContain('Database is down')

    healthy = true
    await wrapper.find('[role="alert"] button').trigger('click')
    await flushPromises()

    expect(wrapper.findAll('article.item-card')).toHaveLength(6)
  })

  it('sends a logged-out visitor to the login page when they place an order', async () => {
    mockFetch(routes())
    const { wrapper, router } = await mountApp('/menu')

    await wrapper.find('article.item-card button').trigger('click') // Add to order
    await wrapper.findAll('button').find((b) => b.text() === 'Place order')?.trigger('click')
    await flushPromises()

    expect(router.currentRoute.value.name).toBe('login')
    expect(router.currentRoute.value.query.redirect).toBe('/menu')
  })

  it('lets a customer add an item and place the order with their token', async () => {
    loginAsCustomer()
    const calls = mockFetch(routes({ 'POST /orders': json(order, 201) }))
    const { wrapper } = await mountApp('/menu')

    // The second card is Fish amok
    await wrapper.findAll('article.item-card')[1]?.find('button').trigger('click')
    expect(wrapper.find('.cart').text()).toContain('1 × Fish amok')
    await wrapper.findAll('button').find((b) => b.text() === 'Place order')?.trigger('click')
    await flushPromises()

    const post = calls.find((c) => c.method === 'POST')
    expect(post?.path).toBe('/orders')
    expect(post?.body).toEqual({ items: [{ menuItemId: 4, quantity: 1 }] }) // no prices, no total
    expect(post?.headers.Authorization).toBe('Bearer test-token')
    expect(wrapper.text()).toContain('Order placed')
    expect(wrapper.find('.cart').text()).toContain('Add an item from the menu to start.')
  })
})
