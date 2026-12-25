import { Prisma } from '../generated/prisma/client.js';
import type {
  Category,
  MenuItem,
  Order,
  OrderItem,
  User,
} from '../generated/prisma/client.js';
import type { AuthUser } from '../common/decorators.js';

// Small factories: a test only writes the fields it cares about
export function aCategory(fields: Partial<Category> = {}): Category {
  return { id: 2, name: 'Mains', ...fields };
}

export function aMenuItem(fields: Partial<MenuItem> = {}): MenuItem {
  return {
    id: 4,
    name: 'Fish amok',
    description: 'Steamed fish curry in banana leaf with rice.',
    price: new Prisma.Decimal('7.50'),
    isAvailable: true,
    categoryId: 2,
    ...fields,
  };
}

export function anOrder(fields: Partial<Order> = {}): Order {
  return {
    id: 1,
    userId: 1,
    status: 'pending',
    total: new Prisma.Decimal('11.50'),
    createdAt: new Date('2026-12-10T11:55:00.000Z'),
    ...fields,
  };
}

export function anOrderItem(fields: Partial<OrderItem> = {}): OrderItem {
  return {
    id: 1,
    orderId: 1,
    menuItemId: 4,
    quantity: 1,
    unitPrice: new Prisma.Decimal('7.50'),
    ...fields,
  };
}

export function aUser(fields: Partial<User> = {}): User {
  return {
    id: 1,
    name: 'Sokha',
    email: 'sokha@example.com',
    role: 'customer',
    passwordHash: '$argon2id$v=19$m=65536,t=3,p=4$fake',
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    ...fields,
  };
}

// The callers, as the JWT guard would put them on the request. Same ids as the seed.
export const sokha: AuthUser = { id: 1, role: 'customer' };
export const dara: AuthUser = { id: 2, role: 'customer' };
export const vanna: AuthUser = { id: 3, role: 'chef' };
export const ratana: AuthUser = { id: 4, role: 'admin' };
