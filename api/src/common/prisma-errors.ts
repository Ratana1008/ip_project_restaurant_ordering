import { Prisma } from '../generated/prisma/client.js';

// P2002 = unique constraint, P2003 = foreign key, P2025 = record not found.
export function prismaCode(e: unknown): string | undefined {
  return e instanceof Prisma.PrismaClientKnownRequestError ? e.code : undefined;
}
