import { Prisma } from "@prisma/client";
import { prisma } from "../db/client.js";
import { createInAppNotifications } from "./notifications.js";

const openStatuses = ["Submitted", "Triaged", "Assigned", "InProgress", "NeedsInfoFromStudent", "ResolutionProposed", "Reopened", "Appealed"] as const;

export async function notifyOverdueCases(now = new Date()) {
  const candidates = await prisma.complaint.findMany({
    where: { status: { in: [...openStatuses] }, dueDate: { lt: now }, ownerUserId: { not: null } },
    select: { id: true },
    orderBy: [{ dueDate: "asc" }, { id: "asc" }],
  });
  let notified = 0;
  for (const { id } of candidates) {
    const created = await prisma.$transaction(async (tx) => {
      const complaint = await tx.complaint.findFirst({
        where: { id, status: { in: [...openStatuses] }, dueDate: { lt: now }, ownerUserId: { not: null } },
        select: { id: true, dueDate: true, ownerUserId: true, component: { select: { name: true } } },
      });
      if (!complaint?.dueDate || !complaint.ownerUserId) return false;
      const gate = await tx.overdueNotification.createMany({
        data: [{ complaintId: complaint.id, dueDate: complaint.dueDate }],
        skipDuplicates: true,
      });
      if (gate.count === 0) return false;
      await createInAppNotifications(tx, [{ userId: complaint.ownerUserId, complaintId: complaint.id, type: "complaint_overdue" }]);
      const hoursOverdue = Math.max(1, Math.floor((now.getTime() - complaint.dueDate.getTime()) / 3_600_000));
      await tx.analyticsEvent.create({ data: { name: "complaint_overdue", properties: { component: complaint.component?.name ?? "Unknown component", hours_overdue: hoursOverdue } } });
      return true;
    }, { timeout: 5_000, isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (created) notified += 1;
  }
  return { scanned: candidates.length, notified };
}
