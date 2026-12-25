// Run with: npx prisma db seed
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { resetDatabase } from './seed-data.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

await resetDatabase(prisma);
console.log(
  `Seeded ${await prisma.user.count()} users, ${await prisma.category.count()} categories, ` +
    `${await prisma.menuItem.count()} menu items and ${await prisma.order.count()} orders`,
);
await prisma.$disconnect();
