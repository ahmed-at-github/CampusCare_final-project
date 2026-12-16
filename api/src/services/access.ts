import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "../db/client.js";
import { AppError } from "../middleware/errors.js";
import type { SessionUser } from "../types/auth.js";
import { buildComplaintAccess, type ComplaintAccess } from "./accessPolicy.js";

export function complaintListWhere(user: SessionUser): Prisma.ComplaintWhereInput {
  const scopes: Prisma.ComplaintWhereInput[] = [
    { participants: { some: { userId: user.id } } },
    { ownerUserId: user.id },
    { tasks: { some: { assignedResolverId: user.id } } },
    { viewers: { some: { userId: user.id, reason: { in: ["shared", "escalated_from"] } } } },
    { AND: [
      { viewers: { some: { userId: user.id, reason: "responsible" } } },
      { OR: [
        { component: { members: { some: { userId: user.id, user: { isActive: true } } } } },
        { tasks: { some: { component: { members: { some: { userId: user.id, user: { isActive: true } } } } } } },
      ] },
    ] },
    { participants: { some: { revealGrants: { some: { resolverUserId: user.id, status: "granted" } } } } },
  ];
  if (user.systemRole === "ccm") scopes.push({ ownedByCcm: true });
  return { OR: scopes };
}

export async function resolveComplaintAccess(
  user: SessionUser,
  complaintId: string,
  client: PrismaClient | Prisma.TransactionClient = prisma,
): Promise<ComplaintAccess> {
  if (user.systemRole === "admin") throw new AppError(403, "FORBIDDEN", "Admins cannot access complaint content");
  const complaint = await client.complaint.findUnique({
    where: { id: complaintId },
    select: {
      ownerUserId: true,
      ownedByCcm: true,
      componentId: true,
      participants: {
        select: {
          userId: true,
          isAnonymous: true,
          revealGrants: {
            where: { resolverUserId: user.id, status: "granted" },
            select: { participantId: true },
          },
        },
      },
      viewers: {
        where: { userId: user.id, reason: { in: ["shared", "escalated_from", "responsible"] } },
        select: { reason: true },
      },
      tasks: {
        select: { id: true, componentId: true, assignedResolverId: true },
      },
    },
  });

  if (!complaint) throw new AppError(404, "COMPLAINT_NOT_FOUND", "The complaint is unavailable");
  const selected = complaint.viewers.some((viewer) => viewer.reason === "responsible");
  const componentIds = [...new Set([complaint.componentId, ...complaint.tasks.map((task) => task.componentId)].filter((id): id is string => Boolean(id)))];
  const eligibleSelected = selected && componentIds.length > 0 && await client.componentMember.count({ where: { userId: user.id, componentId: { in: componentIds }, user: { isActive: true } } }) > 0;
  const access = buildComplaintAccess(user, {
    ownerUserId: complaint.ownerUserId,
    ownedByCcm: complaint.ownedByCcm,
    hasNamedParticipants: complaint.participants.some((participant) => !participant.isAnonymous),
    participantUserIds: complaint.participants.map((participant) => participant.userId),
    assignedTaskIds: complaint.tasks.filter((task) => task.assignedResolverId === user.id).map((task) => task.id),
    isViewer: complaint.viewers.some((viewer) => viewer.reason !== "responsible") || eligibleSelected,
    hasIdentityGrant: complaint.participants.some((participant) => participant.revealGrants.length > 0),
  });
  if (!access.canRead) throw new AppError(404, "COMPLAINT_NOT_FOUND", "The complaint is unavailable");
  return access;
}
