import { request } from './http'
import type { CartLine, Order, OrderStatus } from '@/types'
export function listOrders() { return request<Order[]>('/orders') }
export function getOrder(id: number) { return request<Order>(`/orders/${id}`) }
export function createOrder(lines: CartLine[]) {
  return request<Order>('/orders', { method: 'POST', body: JSON.stringify({ items: lines.map((line) => ({ menuItemId: line.menuItem.id, quantity: line.quantity })) }) })
}
export function updateOrderStatus(id: number, status: OrderStatus) {
  if (status === 'cancelled') return request<Order>(`/orders/${id}/cancel`, { method: 'POST' })
  return request<Order>(`/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) })
}
