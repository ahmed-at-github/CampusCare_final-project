import { Prisma } from "@prisma/client";
import { identityGrantRequestSchema } from "@cmp3/shared";
import { prisma } from "../db/client.js";
import { AppError } from "../middleware/errors.js";
import type { SessionUser } from "../types/auth.js";

export async function setIdentityGrant(user: SessionUser, trackingId: string, input: unknown) {
  if (user.systemRole === "admin") throw new AppError(403, "FORBIDDEN", "Admins cannot manage complaint identity");
  const parsed = identityGrantRequestSchema.safeParse(input);
  if (!parsed.success) throw new AppError(400, "INVALID_IDENTITY_GRANT", "Choose an active resolver");

  return prisma.$transaction(async (tx) => {
    const complaint = await tx.complaint.findUnique({
      where: { trackingId },
      select: {
        id: true,
        componentId: true,
        tasks: { select: { componentId: true } },
        participants: {
          where: { userId: user.id, isAnonymous: true },
          select: {
            id: true,
            revealGrants: {
              where: { status: { in: ["pending", "granted"] } },
              select: { id: true, resolverUserId: true, status: true },
            },
          },
        },
      },
    });
    if (!complaint) throw new AppError(404, "COMPLAINT_NOT_FOUND", "The complaint is unavailable");
    const participant = complaint.participants[0];
    if (!participant) throw new AppError(403, "FORBIDDEN", "Only an anonymous complaint participant can choose an identity resolver");

    const componentIds = [...new Set(complaint.tasks.length
      ? complaint.tasks.map(({ componentId }) => componentId)
      : complaint.componentId ? [complaint.componentId] : [])];
    if (!componentIds.length) throw new AppError(409, "COMPONENT_NOT_READY", "Choose a resolver after this complaint has been routed to a component");

    const membership = await tx.componentMember.findFirst({
      where: {
        componentId: { in: componentIds },
        userId: parsed.data.resolverUserId,
        memberRole: { in: ["resolver", "senior_resolver"] },
        user: { isActive: true },
      },
      select: { userId: true },
    });
    if (!membership) throw new AppError(400, "INVALID_RESOLVER", "Choose an active resolver from a component handling this complaint");

    const current = participant.revealGrants[0];
    if (current?.status === "granted" && current.resolverUserId === membership.userId) return { status: "granted" as const };

    if (participant.revealGrants.length) {
      await tx.identityRevealGrant.updateMany({
        where: { participantId: participant.id, status: { in: ["pending", "granted"] } },
        data: { status: "revoked", resolverUserId: null },
      });
    }
    await tx.identityRevealGrant.create({
      data: { participantId: participant.id, resolverUserId: membership.userId, status: "granted" },
    });
    await tx.analyticsEvent.create({ data: { name: "complaint_identity_reveal", properties: {} } });
    return { status: "granted" as const };
  }, { timeout: 5_000, isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

export async function assertIdentitySelectionComplete(tx: Prisma.TransactionClient, complaintId: string) {
  const missingSelection = await tx.complaintParticipant.count({
    where: { complaintId, isAnonymous: true, revealGrants: { none: { status: "granted" } } },
  });
  if (missingSelection > 0) {
    throw new AppError(409, "IDENTITY_SELECTION_REQUIRED", "An anonymous participant must choose a resolver before case work can begin");
  }
}
