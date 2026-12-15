import { OrderStatus, Prisma, PrismaClient, Role } from '@prisma/client'
import * as argon2 from 'argon2'

const prisma = new PrismaClient()

// Every demo account uses this password (see README).
const DEMO_PASSWORD = 'password123'

const menu: Record<string, [string, string, number, boolean][]> = {
  Starters: [
    ['Fresh spring rolls', 'Rice paper, herbs, prawn, peanut dip.', 3.5, true],
    ['Green mango salad', 'Shredded mango, dried shrimp, lime.', 4, true],
    ['Num pang pâté', 'Cambodian baguette with pâté, pickles, herbs.', 2.5, true],
  ],
  Mains: [
    ['Fish amok', 'Steamed fish curry in banana leaf with rice.', 7.5, true],
    ['Beef lok lak', 'Wok-seared beef, pepper-lime dip, fried egg.', 8, true],
    ['Chicken fried rice', 'Egg, garlic, spring onion.', 5, false],
    ['Kuy teav', 'Pork and rice noodle soup, fried garlic.', 4.5, true],
    ['Samlor korko', 'Green papaya, pumpkin and fish stew.', 6, true],
  ],
  Drinks: [
    ['Iced coffee', 'Strong coffee, condensed milk, ice.', 2.5, true],
    ['Fresh coconut', 'Served in the shell.', 2, true],
    ['Sugarcane juice', 'Pressed to order, with lime.', 2, true],
  ],
  Desserts: [
    ['Sticky rice with mango', 'Coconut cream, sesame.', 3.5, true],
    ['Banana in coconut milk', 'Warm, with tapioca pearls.', 3, true],
  ],
}

type Line = [string, number]
const orders: { email: string; status: OrderStatus; minutesAgo: number; lines: Line[] }[] = [
  { email: 'sokha@example.com', status: 'pending', minutesAgo: 5, lines: [['Fish amok', 1], ['Green mango salad', 1]] },
  { email: 'dara@example.com', status: 'preparing', minutesAgo: 14, lines: [['Beef lok lak', 1], ['Iced coffee', 2]] },
  { email: 'sokha@example.com', status: 'ready', minutesAgo: 35, lines: [['Fresh spring rolls', 2]] },
  { email: 'bopha@example.com', status: 'pending', minutesAgo: 3, lines: [['Kuy teav', 2], ['Fresh coconut', 2]] },
  { email: 'sophea@example.com', status: 'preparing', minutesAgo: 20, lines: [['Samlor korko', 1], ['Sugarcane juice', 1]] },
  { email: 'sokha@example.com', status: 'completed', minutesAgo: 1500, lines: [['Sticky rice with mango', 1], ['Fresh coconut', 1]] },
  { email: 'dara@example.com', status: 'completed', minutesAgo: 1600, lines: [['Beef lok lak', 2]] },
  { email: 'bopha@example.com', status: 'cancelled', minutesAgo: 2900, lines: [['Num pang pâté', 1]] },
]

async function main() {
  // Start from a clean database so the seed can be re-run.
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "OrderItem", "Order", "MenuItem", "Category", "User" RESTART IDENTITY CASCADE',
  )

  const passwordHash = await argon2.hash(DEMO_PASSWORD, { type: argon2.argon2id })
  const people: [string, string, Role][] = [
    ['Sokha', 'sokha@example.com', 'customer'],
    ['Dara', 'dara@example.com', 'customer'],
    ['Chef Vanna', 'vanna@example.com', 'chef'],
    ['Ratana', 'ratana@example.com', 'admin'],
    ['Bopha', 'bopha@example.com', 'customer'],
    ['Sophea', 'sophea@example.com', 'customer'],
  ]
  for (const [name, email, role] of people) {
    await prisma.user.create({ data: { name, email, role, passwordHash } })
  }

  const items = new Map<string, { id: number; price: Prisma.Decimal }>()
  for (const [categoryName, list] of Object.entries(menu)) {
    const category = await prisma.category.create({ data: { name: categoryName } })
    for (const [name, description, price, isAvailable] of list) {
      const item = await prisma.menuItem.create({
        data: { name, description, price, isAvailable, categoryId: category.id },
      })
      items.set(name, { id: item.id, price: item.price })
    }
  }

  for (const o of orders) {
    const user = await prisma.user.findUniqueOrThrow({ where: { email: o.email } })
    const orderItems = o.lines.map(([name, quantity]) => {
      const item = items.get(name)
      if (!item) throw new Error(`Seed refers to unknown menu item: ${name}`)
      return { menuItemId: item.id, quantity, unitPrice: item.price }
    })
    const total = orderItems.reduce(
      (sum, i) => sum.plus(i.unitPrice.mul(i.quantity)),
      new Prisma.Decimal(0),
    )
    await prisma.order.create({
      data: {
        userId: user.id,
        status: o.status,
        total,
        createdAt: new Date(Date.now() - o.minutesAgo * 60_000),
        orderItems: { create: orderItems },
      },
    })
  }

  console.log('Seeded: 6 users, 4 categories, 13 menu items, 8 orders.')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
