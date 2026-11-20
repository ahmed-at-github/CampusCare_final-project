import cron from "node-cron";
import { cleanupOrphanAttachments } from "../services/orphanAttachments.js";

export function startOrphanAttachmentCleanupJob() {
  return cron.schedule("0 * * * *", async () => {
    try {
      await cleanupOrphanAttachments();
    } catch {
      console.error("Orphan attachment cleanup job failed");
    }
  }, { name: "orphan-attachment-cleanup", noOverlap: true, unref: true });
}
