import type { OrderStatus } from '@prisma/client'

// Story 5: status only moves in this order.
const FLOW: OrderStatus[] = ['pending', 'preparing', 'ready', 'completed']

export function nextStatus(status: OrderStatus): OrderStatus | null {
  const i = FLOW.indexOf(status)
  return i === -1 || i === FLOW.length - 1 ? null : FLOW[i + 1]
}

// What the chef sees in the queue.
export const ACTIVE_STATUSES: OrderStatus[] = ['pending', 'preparing', 'ready']
