import { prisma } from "../db/client.js";

export async function closeDatabase(): Promise<void> {
  await prisma.$disconnect();
}
