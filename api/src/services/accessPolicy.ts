import { AppError } from "../middleware/errors.js";

export type ComplaintAccess = {
  canRead: boolean;
  canWriteTask: (taskId: string) => boolean;
  canOwnerAct: boolean;
  canSeeIdentity: boolean;
  roles: string[];
};

export type ComplaintAccessFacts = {
  ownerUserId: string | null;
  ownedByCcm: boolean;
  hasNamedParticipants: boolean;
  participantUserIds: string[];
  assignedTaskIds: string[];
  isViewer: boolean;
  hasIdentityGrant: boolean;
};

export function buildComplaintAccess(
  user: { id: string; systemRole: "user" | "ccm" | "admin" },
  facts: ComplaintAccessFacts,
): ComplaintAccess {
  if (user.systemRole === "admin") throw new AppError(403, "FORBIDDEN", "Admins cannot access complaint content");
  const isComplainer = facts.participantUserIds.includes(user.id);
  const isOwner = facts.ownerUserId === user.id;
  const isAssignedResolver = facts.assignedTaskIds.length > 0;
  const isCcmOwner = user.systemRole === "ccm" && facts.ownedByCcm;
  const roles: string[] = [];
  if (isComplainer) roles.push("Complainer");
  if (isOwner) roles.push("Owner");
  if (isAssignedResolver) roles.push("Assigned Resolver");
  if (isCcmOwner) roles.push("CCM member");
  if ((facts.isViewer || facts.hasIdentityGrant) && !isOwner && !isAssignedResolver) roles.push("Viewer");
  return {
    canRead: roles.length > 0,
    canWriteTask: (taskId) => isAssignedResolver && facts.assignedTaskIds.includes(taskId),
    canOwnerAct: isOwner || isCcmOwner,
    canSeeIdentity: isComplainer || (facts.hasNamedParticipants && (isOwner || isAssignedResolver)) || facts.hasIdentityGrant,
    roles,
  };
}
