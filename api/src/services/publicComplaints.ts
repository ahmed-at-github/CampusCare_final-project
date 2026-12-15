import {
  Prisma,
  type ComplaintStatus as DbComplaintStatus,
} from "@prisma/client";
import { publicComplaintQuerySchema } from "@cmp3/shared";
import { prisma } from "../db/client.js";
import { AppError } from "../middleware/errors.js";
import type { SessionUser } from "../types/auth.js";

const statusToDb: Record<string, DbComplaintStatus> = {
  Submitted: "Submitted",
  Triaged: "Triaged",
  Assigned: "Assigned",
  "In progress": "InProgress",
  "Needs info from student": "NeedsInfoFromStudent",
  "Resolution proposed": "ResolutionProposed",
  Closed: "Closed",
  "Merged (duplicate)": "MergedDuplicate",
  Reopened: "Reopened",
  Appealed: "Appealed",
};
const statusFromDb: Record<DbComplaintStatus, string> = {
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
const categoryFromDb: Record<
  string,
  "Academic" | "Administration" | "Not sure"
> = {
  Academic: "Academic",
  Administration: "Administration",
  NotSure: "Not sure",
};

function previewDescription(description: string): string {
  const characters = Array.from(description);
  return characters.length > 25
    ? `${characters.slice(0, 25).join("")}…`
    : description;
}

function isOverdue(
  dueDate: Date | null,
  status: DbComplaintStatus,
  now = new Date(),
): boolean {
  return (
    dueDate !== null &&
    dueDate < now &&
    status !== "Closed" &&
    status !== "MergedDuplicate"
  );
}

export async function listPublicComplaints(user: SessionUser, input: unknown) {
  const parsed = publicComplaintQuerySchema.safeParse(input);
  if (!parsed.success)
    throw new AppError(
      400,
      "INVALID_PUBLIC_FILTERS",
      "Public complaint filters are invalid",
    );
  const { category, status, component } = parsed.data;
  const conditions: Prisma.ComplaintWhereInput[] = [{ publicOptIn: true }];
  if (category)
    conditions.push({
      category: category === "Not sure" ? "NotSure" : category,
    });
  if (status) conditions.push({ status: statusToDb[status] });
  if (component) {
    conditions.push(
      component === "Not assigned yet"
        ? { componentId: null }
        : { component: { is: { name: component } } },
    );
  }
  const where: Prisma.ComplaintWhereInput = { AND: conditions };

  const [rows, componentRows, unassignedCount] = await prisma.$transaction([
    prisma.complaint.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        category: true,
        description: true,
        component: { select: { name: true } },
        status: true,
        priority: true,
        createdAt: true,
        updatedAt: true,
        dueDate: true,
        outcome: true,
        ownerUserId: true,
      },
    }),
    prisma.complaint.findMany({
      where: { publicOptIn: true, componentId: { not: null } },
      select: { component: { select: { name: true } } },
    }),
    prisma.complaint.count({ where: { publicOptIn: true, componentId: null } }),
  ]);

  const complaintIds = rows.map(({ id }) => id);
  const [coSignerRows, ratingRows] = complaintIds.length
    ? await Promise.all([
        prisma.complaintParticipant.groupBy({
          by: ["complaintId"],
          where: { complaintId: { in: complaintIds }, kind: "cosigner" },
          _count: { _all: true },
        }),
        prisma.complaintParticipant.groupBy({
          by: ["complaintId"],
          where: { complaintId: { in: complaintIds }, rating: { not: null } },
          _avg: { rating: true },
          _count: { rating: true },
        }),
      ])
    : [[], []];
  const coSignerCounts = new Map(
    coSignerRows.map((row) => [row.complaintId, row._count._all]),
  );
  const ratings = new Map(
    ratingRows.map((row) => [
      row.complaintId,
      { average: row._avg.rating, count: row._count.rating },
    ]),
  );
  return {
    items: rows.map((row) => ({
      id: row.id,
      category: categoryFromDb[row.category],
      descriptionPreview: previewDescription(row.description),
      component: row.component?.name ?? "Not assigned yet",
      status: statusFromDb[row.status],
      priority: row.priority,
      submittedAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      dueAt: row.dueDate?.toISOString() ?? null,
      overdue: isOverdue(row.dueDate, row.status),
      coSignerCount: coSignerCounts.get(row.id) ?? 0,
      outcome: row.outcome,
      canRemovePublic:
        user.systemRole === "user" && row.ownerUserId === user.id,
      rating: ratings.get(row.id) ?? { average: null, count: 0 },
    })),
    components: [
      ...new Set(
        componentRows
          .map((row) => row.component?.name)
          .filter((name): name is string => Boolean(name)),
      ),
      ...(unassignedCount > 0 ? ["Not assigned yet"] : []),
    ].sort((a, b) => a.localeCompare(b)),
  };
}

export async function removeComplaintFromPublicView(
  user: SessionUser,
  complaintId: string,
) {
  if (user.systemRole !== "user")
    throw new AppError(
      403,
      "FORBIDDEN",
      "Only the current complaint Owner can change its public visibility",
    );

  return prisma.$transaction(
    async (tx) => {
      const complaint = await tx.complaint.findUnique({
        where: { id: complaintId },
        select: { id: true, ownerUserId: true, publicOptIn: true },
      });
      if (!complaint)
        throw new AppError(
          404,
          "COMPLAINT_NOT_FOUND",
          "The complaint is unavailable",
        );
      if (complaint.ownerUserId !== user.id)
        throw new AppError(
          403,
          "FORBIDDEN",
          "Only the current complaint Owner can change its public visibility",
        );
      if (!complaint.publicOptIn) return { removed: true as const };

      const changed = await tx.complaint.updateMany({
        where: { id: complaint.id, ownerUserId: user.id, publicOptIn: true },
        data: { publicOptIn: false },
      });
      if (changed.count === 0) return { removed: true as const };

      await tx.complaintTimelineEvent.create({
        data: {
          complaintId: complaint.id,
          actorId: user.id,
          actorRole: "Owner",
          type: "public_visibility_removed",
          fromValue: "public",
          toValue: "private",
        },
      });
      return { removed: true as const };
    },
    {
      timeout: 5_000,
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    },
  );
}
