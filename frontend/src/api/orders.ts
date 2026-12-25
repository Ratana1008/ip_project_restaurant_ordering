import { request } from './http'
import { toQueryString } from './query'
import type { CartLine, Order, OrderStatus, Page } from '@/types'

// The server decides what you get: a customer's own orders, the chef's active queue,
// or every order for an admin.
export function listOrders(query: { page?: number; pageSize?: number; status?: OrderStatus } = {}) {
  return request<Page<Order>>(`/orders${toQueryString({ ...query })}`)
}

// The client sends only item ids and quantities. The server sets the user, prices and total.
export function createOrder(lines: CartLine[]) {
  const items = lines.map((l) => ({ menuItemId: l.menuItem.id, quantity: l.quantity }))
  return request<Order>('/orders', { method: 'POST', body: JSON.stringify({ items }) })
}

export function updateOrderStatus(id: number, status: OrderStatus) {
  return request<Order>(`/orders/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
}

export function cancelOrder(id: number) {
  return request<Order>(`/orders/${id}/cancel`, { method: 'POST' })
}
