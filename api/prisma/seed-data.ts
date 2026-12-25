import argon2 from 'argon2';
import type { PrismaClient } from '../src/generated/prisma/client.js';

// Accounts for trying the app (all use the password below). Only the argon2 hash is stored.
export const SEED_PASSWORD = 'password123';
export const seedUsers = [
  { name: 'Sokha', email: 'sokha@example.com', role: 'customer' },
  { name: 'Dara', email: 'dara@example.com', role: 'customer' },
  { name: 'Chef Vanna', email: 'vanna@example.com', role: 'chef' },
  { name: 'Ratana', email: 'ratana@example.com', role: 'admin' },
  { name: 'Bopha', email: 'bopha@example.com', role: 'customer' },
  { name: 'Sophea', email: 'sophea@example.com', role: 'customer' },
] as const;

export const seedCategories = ['Starters', 'Mains', 'Drinks', 'Desserts'] as const;

// [name, description, price, categoryId, isAvailable]. Ids follow the order of this list.
export const seedMenuItems = [
  ['Fresh spring rolls', 'Rice paper, herbs, prawn, peanut dip.', 3.5, 1, true],
  ['Green mango salad', 'Shredded mango, dried shrimp, lime.', 4, 1, true],
  ['Num pang pate', 'Cambodian baguette with pate, pickles, herbs.', 2.5, 1, true],
  ['Fish amok', 'Steamed fish curry in banana leaf with rice.', 7.5, 2, true],
  ['Beef lok lak', 'Wok-seared beef, pepper-lime dip, fried egg.', 8, 2, true],
  ['Chicken fried rice', 'Egg, garlic, spring onion.', 5, 2, false],
  ['Kuy teav', 'Pork and rice noodle soup, fried garlic.', 4.5, 2, true],
  ['Samlor korko', 'Green papaya, pumpkin and fish stew.', 6, 2, true],
  ['Iced coffee', 'Strong coffee, condensed milk, ice.', 2.5, 3, true],
  ['Fresh coconut', 'Served in the shell.', 2, 3, true],
  ['Sugarcane juice', 'Pressed to order, with lime.', 2, 3, true],
  ['Sticky rice with mango', 'Coconut cream, sesame.', 3.5, 4, true],
  ['Banana in coconut milk', 'Warm, with tapioca pearls.', 3, 4, true],
] as const;

// Fixed times, so the e2e tests always see the same order of orders (newest first = highest id first
// for the first five, then the older ones)
const BASE = Date.parse('2026-12-10T12:00:00.000Z');
const minutesAgo = (m: number) => new Date(BASE - m * 60_000);

// [userId, status, minutes ago, [menuItemId, quantity][]]
export const seedOrders = [
  [1, 'pending', 5, [[4, 1], [2, 1]]],
  [2, 'preparing', 14, [[5, 1], [9, 2]]],
  [1, 'ready', 35, [[1, 2]]],
  [5, 'pending', 3, [[7, 2], [10, 2]]],
  [6, 'preparing', 20, [[8, 1], [11, 1]]],
  [1, 'completed', 1500, [[12, 1], [10, 1]]],
  [2, 'completed', 1600, [[5, 2]]],
  [5, 'cancelled', 2900, [[3, 1]]],
] as const;

// Hashing is slow on purpose, so hash the seed password once per process
let hash: string | undefined;

// Empties all tables, restarts the ids at 1, and inserts the seed data.
// The seed script and every e2e test use it.
export async function resetDatabase(prisma: PrismaClient): Promise<void> {
  hash ??= await argon2.hash(SEED_PASSWORD);
  await prisma.$executeRaw`TRUNCATE "OrderItem", "Order", "MenuItem", "Category", "User" RESTART IDENTITY CASCADE`;
  await prisma.user.createMany({
    data: seedUsers.map((u) => ({ ...u, passwordHash: hash! })),
  });
  await prisma.category.createMany({
    data: seedCategories.map((name) => ({ name })),
  });
  await prisma.menuItem.createMany({
    data: seedMenuItems.map(([name, description, price, categoryId, isAvailable]) => ({
      name,
      description,
      price,
      categoryId,
      isAvailable,
    })),
  });
  for (const [userId, status, minutes, lines] of seedOrders) {
    const orderItems = lines.map(([menuItemId, quantity]) => {
      const item = seedMenuItems[menuItemId - 1]!;
      return { menuItemId, quantity, unitPrice: item[2] };
    });
    const total = orderItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
    await prisma.order.create({
      data: {
        userId,
        status,
        total,
        createdAt: minutesAgo(minutes),
        orderItems: { create: orderItems },
      },
    });
  }
}
