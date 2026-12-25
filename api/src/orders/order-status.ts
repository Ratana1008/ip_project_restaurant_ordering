import type { OrderStatus } from '../generated/prisma/client.js';

// Must match the OrderStatus enum in prisma/schema.prisma. The DTOs use it to check input.
export const ORDER_STATUSES = [
  'pending',
  'preparing',
  'ready',
  'completed',
  'cancelled',
] as const;

// Story 5: status only moves in this order.
const FLOW: OrderStatus[] = ['pending', 'preparing', 'ready', 'completed'];

export function nextStatus(status: OrderStatus): OrderStatus | null {
  const i = FLOW.indexOf(status);
  return i === -1 || i === FLOW.length - 1 ? null : FLOW[i + 1]!;
}

// What the chef sees in the queue.
export const ACTIVE_STATUSES: OrderStatus[] = ['pending', 'preparing', 'ready'];
