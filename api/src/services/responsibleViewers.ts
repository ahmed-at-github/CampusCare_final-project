import { Prisma, type PrismaClient } from "@prisma/client";
import { responsibleViewersRequestSchema } from "@cmp3/shared";
import { prisma } from "../db/client.js";
import { AppError } from "../middleware/errors.js";
import type { SessionUser } from "../types/auth.js";
import { resolveComplaintAccess } from "./access.js";

type Client = PrismaClient | Prisma.TransactionClient;

export async function eligibleResponsibleViewers(client: Client, componentIds: string[]) {
  if (!componentIds.length) return [];
  const members = await client.componentMember.findMany({
    where: { componentId: { in: componentIds }, user: { isActive: true } },
    orderBy: [{ component: { name: "asc" } }, { user: { name: "asc" } }],
    select: { userId: true, title: true, component: { select: { name: true } }, user: { select: { name: true } } },
  });
  const unique = new Map<string, { id: string; name: string; title: string; component: string }>();
  for (const member of members) {
    if (!unique.has(member.userId)) unique.set(member.userId, { id: member.userId, name: member.user.name, title: member.title, component: member.component.name });
  }
  return [...unique.values()];
}

async function ownerCase(client: Client, user: SessionUser, trackingId: string) {
  const complaint = await client.complaint.findUnique({
    where: { trackingId },
    select: { id: true, ownerUserId: true, componentId: true, status: true, tasks: { select: { componentId: true } }, viewers: { where: { reason: "responsible" }, select: { userId: true } } },
  });
  if (!complaint) throw new AppError(404, "COMPLAINT_NOT_FOUND", "The complaint is unavailable");
  await resolveComplaintAccess(user, complaint.id, client);
  if (complaint.ownerUserId !== user.id) throw new AppError(403, "FORBIDDEN", "Only the current Owner can manage responsible viewers");
  return complaint;
}

export async function getResponsibleViewerOptions(user: SessionUser, trackingId: string) {
  const complaint = await ownerCase(prisma, user, trackingId);
  const componentIds = [...new Set([complaint.componentId, ...complaint.tasks.map((task) => task.componentId)].filter((id): id is string => Boolean(id)))];
  const candidates = (await eligibleResponsibleViewers(prisma, componentIds)).filter((candidate) => candidate.id !== complaint.ownerUserId);
  const selected = new Set(complaint.viewers.map((viewer) => viewer.userId));
  return { candidates, viewers: candidates.filter((candidate) => selected.has(candidate.id)) };
}

export async function setResponsibleViewers(user: SessionUser, trackingId: string, input: unknown) {
  const parsed = responsibleViewersRequestSchema.safeParse(input);
  if (!parsed.success) throw new AppError(400, "INVALID_VIEWERS", "Choose distinct valid viewers");
  try {
    return await prisma.$transaction(async (tx) => {
      const complaint = await ownerCase(tx, user, trackingId);
      if (complaint.status === "Closed" || complaint.status === "MergedDuplicate") throw new AppError(409, "COMPLAINT_NOT_OPEN", "Viewers can change only while the complaint is open");
      const componentIds = [...new Set([complaint.componentId, ...complaint.tasks.map((task) => task.componentId)].filter((id): id is string => Boolean(id)))];
      const candidates = (await eligibleResponsibleViewers(tx, componentIds)).filter((candidate) => candidate.id !== complaint.ownerUserId);
      const eligible = new Set(candidates.map((candidate) => candidate.id));
      if (parsed.data.userIds.some((id) => !eligible.has(id))) throw new AppError(400, "INVALID_VIEWERS", "Choose active members of the involved components");
      const current = new Set(complaint.viewers.map((viewer) => viewer.userId));
      const selected = new Set(parsed.data.userIds);
      if (current.size === selected.size && [...current].every((id) => selected.has(id))) return { viewers: candidates.filter((candidate) => selected.has(candidate.id)), candidates };
      await tx.complaintViewer.deleteMany({ where: { complaintId: complaint.id, reason: "responsible" } });
      if (parsed.data.userIds.length) await tx.complaintViewer.createMany({ data: parsed.data.userIds.map((userId) => ({ complaintId: complaint.id, userId, reason: "responsible" as const })) });
      await tx.complaintTimelineEvent.create({ data: { complaintId: complaint.id, actorId: user.id, actorRole: "Owner", type: "responsible_viewers_updated", note: `Responsible viewers: ${selected.size} selected` } });
      return { viewers: candidates.filter((candidate) => selected.has(candidate.id)), candidates };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 8_000 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") throw new AppError(409, "COMPLAINT_CHANGED", "The complaint changed. Refresh and try again.");
    throw error;
  }
}

export async function pruneResponsibleViewers(tx: Prisma.TransactionClient, complaintId: string, componentIds: string[]) {
  const eligibleIds = (await eligibleResponsibleViewers(tx, componentIds)).map((candidate) => candidate.id);
  await tx.complaintViewer.deleteMany({ where: { complaintId, reason: "responsible", userId: { notIn: eligibleIds } } });
}

export async function revokeIneligibleResponsibleViewersForUser(tx: Prisma.TransactionClient, userId: string) {
  const grants = await tx.complaintViewer.findMany({
    where: { userId, reason: "responsible" },
    select: { id: true, complaint: { select: { componentId: true, tasks: { select: { componentId: true } } } } },
  });
  if (!grants.length) return;
  const memberships = await tx.componentMember.findMany({ where: { userId, user: { isActive: true } }, select: { componentId: true } });
  const eligibleComponents = new Set(memberships.map((member) => member.componentId));
  const remove = grants.filter(({ complaint }) => ![complaint.componentId, ...complaint.tasks.map((task) => task.componentId)].some((id) => id && eligibleComponents.has(id))).map(({ id }) => id);
  if (remove.length) await tx.complaintViewer.deleteMany({ where: { id: { in: remove } } });
}
