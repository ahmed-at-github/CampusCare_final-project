import { app } from "./app.mjs";
import { config } from "./config.js";
import { sessionPool } from "./auth/session.js";
import { closeDatabase } from "./services/shutdown.js";
import { startOrphanAttachmentCleanupJob } from "./jobs/orphanAttachments.js";
import { startOverdueNotificationJob } from "./jobs/overdueNotifications.js";

const server = app.listen(config.API_PORT, (error?: Error) => {
  if (error) {
    console.error(`API failed to listen on port ${config.API_PORT}: ${error.message}`);
    process.exit(1);
  }
  console.log(`API listening on port ${config.API_PORT} (${config.NODE_ENV})`);
});
const orphanCleanupTask = startOrphanAttachmentCleanupJob();
const overdueNotificationTask = startOverdueNotificationJob();

let closing = false;
async function shutdown(signal: string) {
  if (closing) return;
  closing = true;
  console.log(`Received ${signal}; shutting down`);
  orphanCleanupTask.stop();
  overdueNotificationTask.stop();
  server.close(async (error) => {
    if (error) console.error("HTTP server shutdown failed");
    await Promise.allSettled([closeDatabase(), sessionPool.end()]);
    process.exit(error ? 1 : 0);
  });
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
