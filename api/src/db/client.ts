import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as typeof globalThis & { cmp3Prisma?: PrismaClient };

export const prisma = globalForPrisma.cmp3Prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.cmp3Prisma = prisma;
