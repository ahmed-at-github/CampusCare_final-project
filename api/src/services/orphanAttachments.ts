import { prisma } from "../db/client.js";
import { deleteObject } from "../integrations/storage.js";

const ORPHAN_AGE_MS = 24 * 60 * 60 * 1000;

export async function cleanupOrphanAttachments(now = new Date()): Promise<void> {
  const cutoff = new Date(now.getTime() - ORPHAN_AGE_MS);
  const expired = await prisma.attachment.findMany({
    where: { complaintId: null, status: { in: ["pending", "uploaded", "rejected"] }, createdAt: { lt: cutoff } },
    select: { id: true, storageKey: true },
  });

  for (const attachment of expired) {
    const claimed = await prisma.attachment.updateMany({
      where: { id: attachment.id, complaintId: null, status: { in: ["pending", "uploaded", "rejected"] }, createdAt: { lt: cutoff } },
      data: { status: "rejected" },
    });
    if (claimed.count !== 1) continue;

    try {
      await deleteObject(attachment.storageKey);
      await prisma.attachment.deleteMany({ where: { id: attachment.id, complaintId: null, status: "rejected" } });
    } catch {
      console.error("Orphan attachment cleanup failed");
    }
  }
}
