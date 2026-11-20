import { Prisma } from "@prisma/client";
import { prisma } from "../db/client.js";

const identityFieldPattern = /^(?:user_?id|email|name|student_?id|roll_?number|identity|actor_?id|accessed_?by|resolver_?id|complainer|participant_?id|phone|ip_?address|session_?id|token)$/i;

function containsIdentityField(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(containsIdentityField);
  if (value === null || typeof value !== "object") return false;
  return Object.entries(value).some(([key, nested]) => identityFieldPattern.test(key) || containsIdentityField(nested));
}

export async function emitEvent(name: string, properties: Record<string, unknown> = {}): Promise<void> {
  if (containsIdentityField(properties)) {
    throw new Error("Analytics event properties cannot contain identity fields");
  }

  await prisma.analyticsEvent.create({
    data: {
      name,
      properties: properties as Prisma.InputJsonValue,
    },
  });
}
