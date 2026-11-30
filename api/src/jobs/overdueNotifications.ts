import cron from "node-cron";
import { notifyOverdueCases } from "../services/overdueNotifications.js";

export function startOverdueNotificationJob() {
  return cron.schedule("0 * * * *", async () => {
    try {
      await notifyOverdueCases();
    } catch {
      console.error("Overdue notification job failed");
    }
  }, { name: "overdue-notifications", noOverlap: true, unref: true });
}
