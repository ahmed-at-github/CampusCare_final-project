import { Prisma, type ComplaintStatus as DbComplaintStatus } from "@prisma/client";
import { notificationTypeSchema, type NotificationType } from "@cmp3/shared";
import { prisma } from "../db/client.js";
import { AppError } from "../middleware/errors.js";

type Tx = Prisma.TransactionClient;
type NotificationDraft = { userId: string; complaintId: string | null; type: NotificationType };

const dbToStatus: Record<DbComplaintStatus, string> = {
  Submitted: "Submitted",
  Triaged: "Triaged",
  Assigned: "Assigned",
  InProgress: "In progress",
  NeedsInfoFromStudent: "Needs info from student",
  ResolutionProposed: "Resolution proposed",
  Closed: "Closed",
  MergedDuplicate: "Merged (duplicate)",
  Reopened: "Reopened",
  Appealed: "Appealed",
};

export async function createInAppNotifications(tx: Tx, drafts: NotificationDraft[]) {
  const unique = new Map<string, NotificationDraft>();
  for (const draft of drafts) {
    const type = notificationTypeSchema.parse(draft.type);
    unique.set(`${draft.userId}:${draft.complaintId}:${type}`, { ...draft, type });
  }
  if (!unique.size) return;
  await tx.notification.createMany({ data: [...unique.values()].map((draft) => ({ ...draft, channel: "in_app" as const })) });
}

export async function listNotifications(userId: string) {
  const [rows, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 100,
      select: {
        id: true,
        type: true,
        createdAt: true,
        readAt: true,
        complaint: { select: { trackingId: true, status: true } },
      },
    }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ]);

  return {
    items: rows.map((row) => ({
      id: row.id,
      type: row.type,
      createdAt: row.createdAt.toISOString(),
      readAt: row.readAt?.toISOString() ?? null,
      complaint: row.complaint ? { trackingId: row.complaint.trackingId, status: dbToStatus[row.complaint.status] } : null,
    })),
    unreadCount,
  };
}

export async function getUnreadNotificationCount(userId: string) {
  return { unreadCount: await prisma.notification.count({ where: { userId, readAt: null } }) };
}

export async function markNotificationRead(userId: string, notificationId: string) {
  return prisma.$transaction(async (tx) => {
    const notification = await tx.notification.findFirst({ where: { id: notificationId, userId }, select: { id: true, readAt: true } });
    if (!notification) throw new AppError(404, "NOTIFICATION_NOT_FOUND", "The notification is unavailable");
    const updated = notification.readAt ? 0 : (await tx.notification.updateMany({
      where: { id: notification.id, userId, readAt: null },
      data: { readAt: new Date() },
    })).count;
    const unreadCount = await tx.notification.count({ where: { userId, readAt: null } });
    return { updated, unreadCount };
  });
}

export async function markAllNotificationsRead(userId: string) {
  return prisma.$transaction(async (tx) => {
    const { count: updated } = await tx.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
    const unreadCount = await tx.notification.count({ where: { userId, readAt: null } });
    return { updated, unreadCount };
  });
}
