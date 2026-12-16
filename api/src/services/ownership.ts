import { Prisma, type ComplaintStatus } from "@prisma/client";
import {
  COMPLAINT_STATUS,
  delegateComplaintRequestSchema,
  reassignComplaintTaskRequestSchema,
  forwardComplaintRequestSchema,
  mergeComplaintRequestSchema,
  shareComplaintRequestSchema,
  dueDateFromPriority,
  priorityDeadlineNote,
} from "@cmp3/shared";
import { prisma } from "../db/client.js";
import { AppError } from "../middleware/errors.js";
import type { SessionUser } from "../types/auth.js";
import { resolveComplaintAccess } from "./access.js";
import { assertIdentitySelectionComplete } from "./identityGrants.js";
import { createInAppNotifications } from "./notifications.js";
import { pruneResponsibleViewers } from "./responsibleViewers.js";

type Tx = Prisma.TransactionClient;
type OwnerContext = {
  id: string;
  trackingId: string;
  status: ComplaintStatus;
  category: "Academic" | "Administration" | "NotSure";
  componentId: string | null;
  originalComponentId: string | null;
  ownerUserId: string | null;
  ownerComponentId: string | null;
  ownedByCcm: boolean;
  priority: "Critical" | "High" | "Medium" | "Low" | null;
  dueDate: Date | null;
  taskComponentIds: string[];
};

const mergeableStatuses = ["Submitted", "Triaged", "Assigned", "InProgress"] as const;

function complaintTitle(description: string): string {
  const firstLine = description.trim().split(/[\n.!?]/, 1)[0]?.trim() ?? "Complaint details";
  return firstLine.length > 157 ? `${firstLine.slice(0, 157).trimEnd()}…` : firstLine || "Complaint details";
}

function mapMergeCandidateStatus(status: string) {
  return status === "InProgress" ? COMPLAINT_STATUS.IN_PROGRESS : status;
}

function failPayload(message: string): never {
  throw new AppError(400, "INVALID_OWNERSHIP_ACTION", message);
}

function assertOpen(complaint: OwnerContext) {
  if (complaint.status === "Closed" || complaint.status === "MergedDuplicate") {
    throw new AppError(409, "COMPLAINT_NOT_OPEN", "Ownership can only change on an open complaint");
  }
}

async function loadOwnerContext(tx: Tx, user: SessionUser, trackingId: string) {
  const complaint = await tx.complaint.findUnique({
    where: { trackingId },
    select: {
      id: true, trackingId: true, status: true, category: true, componentId: true, originalComponentId: true, ownerUserId: true,
      ownerComponentId: true, ownedByCcm: true, priority: true, dueDate: true,
      tasks: { select: { componentId: true } },
    },
  });
  if (!complaint) throw new AppError(404, "COMPLAINT_NOT_FOUND", "The complaint is unavailable");
  const access = await resolveComplaintAccess(user, complaint.id, tx);
  if (!access.canOwnerAct || !(access.roles.includes("Owner") || access.roles.includes("CCM member"))) {
    throw new AppError(403, "FORBIDDEN", "Only the current Owner can change complaint ownership");
  }
  const { tasks, ...record } = complaint;
  return { ...record, taskComponentIds: tasks.map(({ componentId }) => componentId) } as OwnerContext;
}

function actorRole(user: SessionUser, complaint: OwnerContext) {
  return complaint.ownedByCcm && user.systemRole === "ccm" ? "CCM member" : "Owner";
}

async function seniorResolver(tx: Tx, componentId: string) {
  const member = await tx.componentMember.findFirst({
    where: { componentId, memberRole: "senior_resolver", user: { isActive: true } },
    orderBy: { createdAt: "asc" },
    select: { userId: true, title: true },
  });
  if (!member) throw new AppError(409, "OWNER_UNAVAILABLE", "The selected component has no active Senior Resolver");
  return member;
}

async function validateComponent(tx: Tx, complaint: OwnerContext, componentId: string) {
  const component = await tx.component.findUnique({
    where: { id: componentId },
    select: { id: true, name: true, parentComponentId: true, rankLevel: true, layer: { select: { name: true } } },
  });
  if (!component) throw new AppError(400, "INVALID_COMPONENT", "Choose a valid component");
  if (complaint.category !== "NotSure" && component.layer.name !== complaint.category) {
    throw new AppError(400, "INVALID_COMPONENT", "Choose a component in the complaint category");
  }
  return component;
}

async function validateShareComponent(tx: Tx, componentId: string) {
  const component = await tx.component.findUnique({
    where: { id: componentId },
    select: { id: true, name: true, parentComponentId: true, rankLevel: true, layer: { select: { name: true } } },
  });
  if (!component) throw new AppError(400, "INVALID_COMPONENT", "Choose a valid component");
  if (component.layer.name !== "Academic" && component.layer.name !== "Administration") {
    throw new AppError(400, "INVALID_COMPONENT", "Choose an Academic or Administration component");
  }
  return component;
}

async function roleForOwner(tx: Tx, complaint: OwnerContext, user: SessionUser) {
  if (complaint.ownedByCcm && user.systemRole === "ccm") return "senior_resolver" as const;
  if (!complaint.ownerComponentId || complaint.ownerUserId !== user.id) {
    throw new AppError(403, "FORBIDDEN", "Only the current Owner can change complaint ownership");
  }
  const membership = await tx.componentMember.findUnique({
    where: { componentId_userId: { componentId: complaint.ownerComponentId, userId: user.id } },
    select: { memberRole: true },
  });
  if (!membership) throw new AppError(403, "FORBIDDEN", "The Owner is no longer a member of this component");
  return membership.memberRole;
}

async function assertDelegationAllowed(tx: Tx, complaint: OwnerContext, user: SessionUser, targetRole: "resolver" | "senior_resolver", policyComponentId = complaint.ownerComponentId) {
  if (!policyComponentId) throw new AppError(409, "NO_OWNER_COMPONENT", "This complaint has no component Owner");
  const fromMemberRole = await roleForOwner(tx, complaint, user);
  const allowed = await tx.delegationRule.findUnique({
    where: { componentId_fromMemberRole_toMemberRole: {
      componentId: policyComponentId, fromMemberRole, toMemberRole: targetRole,
    } },
    select: { id: true },
  });
  assertDelegationRulePresent(Boolean(allowed));
}

export function assertDelegationRulePresent(hasMatchingRule: boolean) {
  if (!hasMatchingRule) throw new AppError(403, "DELEGATION_NOT_ALLOWED", "The component has no rule allowing this assignment");
}

async function clearAssignments(tx: Tx, complaintId: string) {
  await tx.complaintTask.deleteMany({ where: { complaintId } });
}

async function resetIdentityGrant(tx: Tx, complaint: OwnerContext) {
  await tx.identityRevealGrant.updateMany({
    where: { status: { in: ["pending", "granted"] }, participant: { complaintId: complaint.id, isAnonymous: true } },
    data: { resolverUserId: null, status: "pending" },
  });
}

async function appendTimeline(tx: Tx, input: {
  complaintId: string; userId: string; actorRole: string; type: "delegated" | "forwarded" | "escalated" | "shared";
  fromValue?: string | null; toValue?: string | null; note?: string | null;
}) {
  await tx.complaintTimelineEvent.create({
    data: {
      complaintId: input.complaintId, actorId: input.userId, actorRole: input.actorRole, type: input.type,
      fromValue: input.fromValue ?? null, toValue: input.toValue ?? null, note: input.note ?? null,
    },
  });
}

async function recordAnalytics(tx: Tx, name: string, properties: Prisma.InputJsonObject = {}) {
  await tx.analyticsEvent.create({ data: { name, properties } });
}

async function getParticipantIds(tx: Tx, complaintId: string) {
  return (await tx.complaintParticipant.findMany({ where: { complaintId }, select: { userId: true } })).map(({ userId }) => userId);
}

async function getAnonymousParticipantIds(tx: Tx, complaintId: string) {
  return (await tx.complaintParticipant.findMany({ where: { complaintId, isAnonymous: true }, select: { userId: true } })).map(({ userId }) => userId);
}

export async function getOwnershipOptions(user: SessionUser, trackingId: string) {
  return prisma.$transaction(async (tx) => {
    const complaint = await loadOwnerContext(tx, user, trackingId);
    const rows = await tx.component.findMany({
      orderBy: [{ rankLevel: "desc" }, { name: "asc" }],
      select: {
        id: true, name: true, parentComponentId: true, rankLevel: true, layer: { select: { name: true } },
        members: {
          where: { user: { isActive: true } },
          orderBy: [{ memberRole: "asc" }, { title: "asc" }],
          select: { userId: true, title: true, memberRole: true, user: { select: { name: true } } },
        },
        delegationRules: { where: { fromMemberRole: "senior_resolver" }, select: { toMemberRole: true } },
      },
    });
    const mapComponent = (component: typeof rows[number]) => {
      const senior = component.members.find((member) => member.memberRole === "senior_resolver");
      return {
        id: component.id,
        name: component.name,
        category: component.layer.name,
        parentComponentId: component.parentComponentId,
        rankLevel: component.rankLevel,
        seniorResolverId: senior?.userId ?? null,
        seniorResolverTitle: senior?.title ?? null,
        resolvers: component.members.filter((member) => component.delegationRules.some((rule) => rule.toMemberRole === member.memberRole))
          .map((member) => ({ id: member.userId, name: member.user.name, title: member.title, memberRole: member.memberRole })),
      };
    };
    const allComponents = rows.map(mapComponent);
    return { components: allComponents };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

export async function delegateComplaint(user: SessionUser, trackingId: string, input: unknown) {
  const parsed = delegateComplaintRequestSchema.safeParse(input);
  if (!parsed.success) failPayload("Choose a resolver for this component");
  const result = await prisma.$transaction(async (tx) => {
    const complaint = await loadOwnerContext(tx, user, trackingId);
    if (!(complaint.status === "Triaged" || complaint.status === "Reopened" || complaint.status === "Appealed")) {
      throw new AppError(409, "INVALID_DELEGATION_STATUS", "A task can only be delegated from Triaged, Reopened, or Appealed");
    }
    await assertIdentitySelectionComplete(tx, complaint.id);
    if (!complaint.ownerComponentId) throw new AppError(409, "NO_OWNER_COMPONENT", "This complaint has no component Owner");
    const target = await tx.componentMember.findFirst({
      where: { componentId: complaint.ownerComponentId, userId: parsed.data.resolverId, user: { isActive: true } },
      select: { memberRole: true },
    });
    if (!target) throw new AppError(400, "INVALID_RESOLVER", "Choose an active resolver in the Owner’s component");
    await assertDelegationAllowed(tx, complaint, user, target.memberRole);
    if ((complaint.status === "Reopened" || complaint.status === "Appealed") && !parsed.data.priority) {
      failPayload("Choose a priority before resuming this case");
    }
    const now = new Date();
    const priority = parsed.data.priority ?? complaint.priority;
    const dueDate = parsed.data.priority ? dueDateFromPriority(parsed.data.priority, now, parsed.data) : complaint.dueDate;
    await clearAssignments(tx, complaint.id);
    const task = await tx.complaintTask.create({
      data: { complaintId: complaint.id, componentId: complaint.ownerComponentId, assignedResolverId: parsed.data.resolverId, status: "Assigned", dueDate },
      select: { id: true },
    });
    await pruneResponsibleViewers(tx, complaint.id, [...new Set([complaint.componentId, complaint.ownerComponentId].filter((id): id is string => Boolean(id)))]);
    const updated = await tx.complaint.updateMany({
      where: { id: complaint.id, status: complaint.status, ownerUserId: complaint.ownerUserId },
      data: { status: "Assigned", priority, dueDate, ...(parsed.data.priority ? {
        customDueDays: parsed.data.priority === "Custom" ? parsed.data.customDueDays! : null,
        customDueHours: parsed.data.priority === "Custom" ? parsed.data.customDueHours! : null,
      } : {}) },
    });
    if (updated.count !== 1) throw new AppError(409, "COMPLAINT_CHANGED", "The complaint changed. Refresh and try again.");
    await appendTimeline(tx, { complaintId: complaint.id, userId: user.id, actorRole: actorRole(user, complaint), type: "delegated", fromValue: complaint.status, toValue: "Assigned", note: "Task assigned to a resolver" });
    await recordAnalytics(tx, "complaint_delegated", { task_count: 1 });
    if (parsed.data.priority) {
      await tx.complaintTimelineEvent.create({ data: { complaintId: complaint.id, actorId: user.id, actorRole: actorRole(user, complaint), type: "priority_changed", fromValue: complaint.priority, toValue: parsed.data.priority, note: priorityDeadlineNote(complaint.dueDate, dueDate!) } });
    }
    await createInAppNotifications(tx, [...new Set([...await getParticipantIds(tx, complaint.id), parsed.data.resolverId])].map((userId) => ({ userId, complaintId: complaint.id, type: "complaint_delegated" })));
    return { taskId: task.id, status: "Assigned" as const };
  }, { timeout: 8_000, isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  return result;
}

export async function reassignComplaintTask(user: SessionUser, trackingId: string, taskId: string, input: unknown) {
  const parsed = reassignComplaintTaskRequestSchema.safeParse(input);
  if (!parsed.success) failPayload("Choose a resolver for this task");
  const result = await prisma.$transaction(async (tx) => {
    const complaint = await loadOwnerContext(tx, user, trackingId);
    assertOpen(complaint);
    const task = await tx.complaintTask.findFirst({ where: { id: taskId, complaintId: complaint.id }, select: { id: true, componentId: true, assignedResolverId: true } });
    if (!task) throw new AppError(404, "TASK_NOT_FOUND", "The task is unavailable");
    const target = await tx.componentMember.findFirst({
      where: { componentId: task.componentId, userId: parsed.data.resolverId, user: { isActive: true } },
      select: { memberRole: true },
    });
    if (!target) throw new AppError(400, "INVALID_RESOLVER", "Choose an active resolver in the task’s component");
    await assertDelegationAllowed(tx, complaint, user, target.memberRole, task.componentId);
    const updated = await tx.complaintTask.updateMany({ where: { id: task.id, assignedResolverId: task.assignedResolverId }, data: { assignedResolverId: parsed.data.resolverId } });
    if (updated.count !== 1) throw new AppError(409, "TASK_CHANGED", "The task changed. Refresh and try again.");
    await appendTimeline(tx, { complaintId: complaint.id, userId: user.id, actorRole: actorRole(user, complaint), type: "delegated", fromValue: task.assignedResolverId, toValue: parsed.data.resolverId, note: "Task reassigned" });
    await recordAnalytics(tx, "complaint_delegated", { task_count: 1, reassigned: true });
    const participantIds = await getParticipantIds(tx, complaint.id);
    await createInAppNotifications(tx, [...new Set([...participantIds, ...(task.assignedResolverId ? [task.assignedResolverId] : []), parsed.data.resolverId])].map((userId) => ({ userId, complaintId: complaint.id, type: "complaint_task_reassigned" })));
    return { success: true };
  }, { timeout: 8_000, isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  return result;
}

export async function forwardComplaint(user: SessionUser, trackingId: string, input: unknown) {
  const parsed = forwardComplaintRequestSchema.safeParse(input);
  if (!parsed.success) failPayload("Choose a receiving component");
  const result = await prisma.$transaction(async (tx) => {
    const complaint = await loadOwnerContext(tx, user, trackingId);
    assertOpen(complaint);
    if (complaint.ownedByCcm && (!complaint.priority || !complaint.dueDate)) {
      throw new AppError(409, "PRIORITY_REQUIRED", "Set a priority and due date before routing this case");
    }
    const component = await validateComponent(tx, complaint, parsed.data.componentId);
    if (component.id === complaint.componentId) failPayload("Choose a different component");
    const senior = await seniorResolver(tx, component.id);
    await clearAssignments(tx, complaint.id);
    await tx.complaintViewer.deleteMany({ where: { complaintId: complaint.id, reason: { in: ["shared", "escalated_from"] } } });
    await pruneResponsibleViewers(tx, complaint.id, [component.id]);
    if (complaint.ownedByCcm) {
      const ccmMembers = await tx.user.findMany({ where: { systemRole: "ccm", isActive: true }, select: { id: true } });
      await tx.complaintViewer.createMany({ data: ccmMembers.map(({ id }) => ({ complaintId: complaint.id, userId: id, reason: "ccm_routing_metadata" as const })) });
    }
    await resetIdentityGrant(tx, complaint);
    const updated = await tx.complaint.updateMany({
      where: { id: complaint.id, status: complaint.status, ownerUserId: complaint.ownerUserId },
      data: {
        componentId: component.id,
        originalComponentId: complaint.originalComponentId ?? component.id,
        ownerComponentId: component.id,
        ownerUserId: senior.userId,
        ownedByCcm: false,
        status: "Triaged",
      },
    });
    if (updated.count !== 1) throw new AppError(409, "COMPLAINT_CHANGED", "The complaint changed. Refresh and try again.");
    await appendTimeline(tx, { complaintId: complaint.id, userId: user.id, actorRole: actorRole(user, complaint), type: "forwarded", fromValue: complaint.componentId, toValue: component.id, note: `Forwarded to ${component.name}` });
    if (complaint.ownedByCcm) {
      await recordAnalytics(tx, "complaint_routed", { method: "ccm", category: complaint.category });
    } else {
      await recordAnalytics(tx, "complaint_forwarded", { category: complaint.category });
    }
    const participantIds = await getParticipantIds(tx, complaint.id);
    const anonymousParticipantIds = await getAnonymousParticipantIds(tx, complaint.id);
    await createInAppNotifications(tx, [...new Set([...participantIds, senior.userId])].map((userId) => ({ userId, complaintId: complaint.id, type: "complaint_forwarded" })));
    await createInAppNotifications(tx, anonymousParticipantIds.map((userId) => ({ userId, complaintId: complaint.id, type: "identity_reselection_required" })));
    return {};
  }, { timeout: 8_000, isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  return result;
}

export async function mergeComplaint(user: SessionUser, trackingId: string, input: unknown) {
  const parsed = mergeComplaintRequestSchema.safeParse(input);
  if (!parsed.success) failPayload("Choose the complaint that will survive the merge");
  const result = await prisma.$transaction(async (tx) => {
    const duplicate = await loadOwnerContext(tx, user, trackingId);
    if (!mergeableStatuses.includes(duplicate.status as (typeof mergeableStatuses)[number])) {
      throw new AppError(409, "INVALID_MERGE_STATUS", "This complaint can no longer be merged");
    }
    const existingDuplicates = await tx.complaint.findFirst({
      where: { mergedIntoId: duplicate.id },
      select: { id: true },
    });
    if (existingDuplicates) {
      throw new AppError(409, "MERGE_SURVIVOR_PROTECTED", "This case is already the survivor of merged complaints and cannot be merged away");
    }
    const survivor = await tx.complaint.findUnique({
      where: { trackingId: parsed.data.survivorTrackingId },
      select: {
        id: true,
        trackingId: true,
        componentId: true,
        status: true,
        ownerUserId: true,
      },
    });
    if (!survivor || survivor.id === duplicate.id) throw new AppError(400, "INVALID_MERGE_TARGET", "Choose a different existing complaint");
    if (!mergeableStatuses.includes(survivor.status as (typeof mergeableStatuses)[number])) {
      throw new AppError(409, "INVALID_MERGE_TARGET", "The surviving complaint must still be open");
    }
    if (!duplicate.ownedByCcm && duplicate.componentId !== survivor.componentId) {
      throw new AppError(400, "CROSS_COMPONENT_MERGE_REQUIRES_CCM", "Only CCM can merge complaints from different components");
    }
    const duplicateRecord = await tx.complaint.findUniqueOrThrow({
      where: { id: duplicate.id },
      select: {
        flaggedAlreadyRaised: true,
        participants: { where: { kind: "complainer" }, take: 1, select: { userId: true, isAnonymous: true } },
      },
    });
    if (duplicateRecord.flaggedAlreadyRaised && duplicateRecord.participants[0]) {
      const complainer = duplicateRecord.participants[0];
      const existing = await tx.complaintParticipant.findUnique({ where: { complaintId_userId: { complaintId: survivor.id, userId: complainer.userId } }, select: { id: true } });
      if (!existing) {
        const cosigner = await tx.complaintParticipant.create({
          data: { complaintId: survivor.id, userId: complainer.userId, kind: "cosigner", isAnonymous: complainer.isAnonymous },
          select: { id: true },
        });
        if (complainer.isAnonymous) {
          await tx.identityRevealGrant.create({ data: { participantId: cosigner.id, status: "pending" } });
        }
      }
    }
    const now = new Date();
    const changed = await tx.complaint.updateMany({
      where: { id: duplicate.id, status: duplicate.status, ownerUserId: duplicate.ownerUserId },
      data: { status: "MergedDuplicate", mergedIntoId: survivor.id, closedAt: now },
    });
    if (changed.count !== 1) throw new AppError(409, "COMPLAINT_CHANGED", "The complaint changed. Refresh and try again.");
    await tx.complaintTimelineEvent.create({ data: {
      complaintId: duplicate.id,
      actorId: user.id,
      actorRole: actorRole(user, duplicate),
      type: "merged",
      fromValue: duplicate.status,
      toValue: "MergedDuplicate",
      note: `Merged into ${survivor.trackingId}`,
    } });
    await tx.complaintTimelineEvent.create({ data: {
      complaintId: survivor.id,
      actorId: user.id,
      actorRole: actorRole(user, duplicate),
      type: "duplicate_merged",
      note: `Duplicate ${duplicate.trackingId} was merged into this complaint.`,
    } });
    const [duplicateParticipants, survivorParticipants, duplicateTasks, survivorTasks] = await Promise.all([
      tx.complaintParticipant.findMany({ where: { complaintId: duplicate.id }, select: { userId: true } }),
      tx.complaintParticipant.findMany({ where: { complaintId: survivor.id }, select: { userId: true } }),
      tx.complaintTask.findMany({ where: { complaintId: duplicate.id }, select: { assignedResolverId: true } }),
      tx.complaintTask.findMany({ where: { complaintId: survivor.id }, select: { assignedResolverId: true } }),
    ]);
    await createInAppNotifications(tx, [...new Set([
      ...duplicateParticipants.map(({ userId }) => userId),
      ...(duplicate.ownerUserId ? [duplicate.ownerUserId] : []),
      ...duplicateTasks.flatMap(({ assignedResolverId }) => assignedResolverId ? [assignedResolverId] : []),
    ])].map((userId) => ({ userId, complaintId: duplicate.id, type: "complaint_merged_duplicate" })));
    await createInAppNotifications(tx, [...new Set([
      ...survivorParticipants.map(({ userId }) => userId),
      ...(survivor.ownerUserId ? [survivor.ownerUserId] : []),
      ...survivorTasks.flatMap(({ assignedResolverId }) => assignedResolverId ? [assignedResolverId] : []),
    ])].map((userId) => ({ userId, complaintId: survivor.id, type: "complaint_duplicate_merged" })));
    return { mergedIntoTrackingId: survivor.trackingId };
  }, { timeout: 8_000, isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  return { status: "Merged (duplicate)" as const, ...result };
}

export async function getOwnerMergeCandidates(
  user: SessionUser,
  trackingId: string,
  input: { search?: string; cursor?: string },
) {
  const duplicate = await prisma.$transaction((tx) => loadOwnerContext(tx, user, trackingId));
  if (duplicate.ownedByCcm || user.systemRole === "ccm") {
    throw new AppError(403, "FORBIDDEN", "This merge candidate list is for component Owners");
  }
  if (!mergeableStatuses.includes(duplicate.status as (typeof mergeableStatuses)[number])) {
    throw new AppError(409, "INVALID_MERGE_STATUS", "This complaint can no longer be merged");
  }
  const existingDuplicates = await prisma.complaint.findFirst({
    where: { mergedIntoId: duplicate.id },
    select: { id: true },
  });
  if (existingDuplicates) {
    throw new AppError(409, "MERGE_SURVIVOR_PROTECTED", "This case is already the survivor of merged complaints and cannot be merged away");
  }
  if (!duplicate.componentId) throw new AppError(409, "NO_OWNER_COMPONENT", "This complaint has no component for a same-component merge");

  const search = input.search?.trim();
  const rows = await prisma.complaint.findMany({
    where: {
      id: { not: duplicate.id },
      componentId: duplicate.componentId,
      status: { in: [...mergeableStatuses] },
      ...(search ? { OR: [
        { trackingId: { contains: search, mode: "insensitive" as const } },
        { description: { contains: search, mode: "insensitive" as const } },
      ] } : {}),
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    ...(input.cursor ? { cursor: { id: input.cursor }, skip: 1 } : {}),
    take: 26,
    select: { id: true, trackingId: true, description: true, status: true, component: { select: { name: true } } },
  });
  const hasMore = rows.length > 25;
  const page = hasMore ? rows.slice(0, 25) : rows;
  const counts = await prisma.complaintParticipant.groupBy({
    by: ["complaintId"],
    where: { complaintId: { in: page.map((row) => row.id) }, kind: "cosigner" },
    _count: { _all: true },
  });
  const coSignerCounts = new Map(counts.map((row) => [row.complaintId, row._count._all]));
  return {
    items: page.map((row) => ({
      id: row.id,
      trackingId: row.trackingId,
      title: complaintTitle(row.description),
      component: row.component?.name ?? "Unknown component",
      status: mapMergeCandidateStatus(row.status),
      coSignerCount: coSignerCounts.get(row.id) ?? 0,
    })),
    nextCursor: hasMore ? page.at(-1)?.id ?? null : null,
  };
}

export async function escalateComplaint(user: SessionUser, trackingId: string) {
  const result = await prisma.$transaction(async (tx) => {
    const complaint = await loadOwnerContext(tx, user, trackingId);
    assertOpen(complaint);
    if (!complaint.ownerComponentId || !complaint.ownerUserId) throw new AppError(409, "ESCALATION_AT_TOP", "This complaint is already at the top of the hierarchy");
    const current = await tx.component.findUnique({ where: { id: complaint.ownerComponentId }, select: { parentComponentId: true } });
    if (!current?.parentComponentId) throw escalationAtTop();
    const parent = await tx.component.findUnique({ where: { id: current.parentComponentId }, select: { id: true, name: true } });
    if (!parent) throw new AppError(409, "ESCALATION_AT_TOP", "No higher component is available");
    const senior = await seniorResolver(tx, parent.id);
    await clearAssignments(tx, complaint.id);
    await tx.complaintViewer.deleteMany({ where: { complaintId: complaint.id, reason: { in: ["shared", "escalated_from"] } } });
    await pruneResponsibleViewers(tx, complaint.id, [parent.id]);
    await tx.complaintViewer.create({ data: { complaintId: complaint.id, userId: complaint.ownerUserId, reason: "escalated_from" } });
    await resetIdentityGrant(tx, complaint);
    const updated = await tx.complaint.updateMany({
      where: { id: complaint.id, status: complaint.status, ownerUserId: complaint.ownerUserId },
      data: { componentId: parent.id, ownerComponentId: parent.id, ownerUserId: senior.userId, ownedByCcm: false, status: "Triaged" },
    });
    if (updated.count !== 1) throw new AppError(409, "COMPLAINT_CHANGED", "The complaint changed. Refresh and try again.");
    await appendTimeline(tx, { complaintId: complaint.id, userId: user.id, actorRole: actorRole(user, complaint), type: "escalated", fromValue: complaint.ownerComponentId, toValue: parent.id, note: `Escalated to ${parent.name}` });
    await recordAnalytics(tx, "complaint_escalated", { category: complaint.category });
    await createInAppNotifications(tx, [...new Set([...await getParticipantIds(tx, complaint.id), senior.userId])].map((userId) => ({ userId, complaintId: complaint.id, type: "complaint_escalated" })));
    await createInAppNotifications(tx, (await getAnonymousParticipantIds(tx, complaint.id)).map((userId) => ({ userId, complaintId: complaint.id, type: "identity_reselection_required" })));
    return {};
  }, { timeout: 8_000, isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  return result;
}

export function escalationAtTop() {
  return new AppError(409, "ESCALATION_AT_TOP", "This complaint is already at the top of the hierarchy");
}

export async function shareComplaint(user: SessionUser, trackingId: string, input: unknown) {
  const parsed = shareComplaintRequestSchema.safeParse(input);
  if (!parsed.success) failPayload("Select one or more additional components");
  const result = await prisma.$transaction(async (tx) => {
    const complaint = await loadOwnerContext(tx, user, trackingId);
    assertOpen(complaint);
    if (complaint.status !== "Triaged" && complaint.status !== "Assigned") {
      throw new AppError(409, "INVALID_SHARE_STATUS", "Share + Subtasks is available while the case is Triaged or Assigned");
    }
    if (!complaint.componentId) throw new AppError(409, "NO_COMPONENT", "Route the complaint to a component before sharing it");
    if (new Set(parsed.data.componentIds).size !== parsed.data.componentIds.length ||
      parsed.data.componentIds.some((id) => id === complaint.componentId || complaint.taskComponentIds.includes(id))) {
      failPayload("Choose only components that are not already involved in this complaint");
    }
    const ids = [...new Set([complaint.componentId, ...complaint.taskComponentIds, ...parsed.data.componentIds])];
    const components = await Promise.all(ids.map((id) => validateShareComponent(tx, id)));
    const componentOwners = await Promise.all(components.map(async (component) => ({ component, senior: await seniorResolver(tx, component.id) })));
    const highestRank = Math.max(...components.map((component) => component.rankLevel));
    const highest = componentOwners.filter(({ component }) => component.rankLevel === highestRank);
    if (highest.length !== 1) throw new AppError(409, "OWNER_RANK_TIE", "The involved components have a rank tie. Ask an administrator to resolve it.");
    const owner = highest[0]!.senior;
    const now = new Date();
    await clearAssignments(tx, complaint.id);
    await tx.complaintTask.createMany({ data: componentOwners.map(({ component, senior }) => ({ complaintId: complaint.id, componentId: component.id, assignedResolverId: senior.userId, status: "Assigned", dueDate: complaint.dueDate })) });
    await tx.complaintViewer.deleteMany({ where: { complaintId: complaint.id, reason: { in: ["shared", "escalated_from"] } } });
    await pruneResponsibleViewers(tx, complaint.id, ids);
    const viewers = await tx.componentMember.findMany({ where: { componentId: { in: ids }, user: { isActive: true } }, select: { userId: true } });
    await tx.complaintViewer.createMany({ data: [...new Set(viewers.map(({ userId }) => userId))].filter((id) => id !== owner.userId).map((userId) => ({ complaintId: complaint.id, userId, reason: "shared" as const })) });
    await resetIdentityGrant(tx, complaint);
    const updated = await tx.complaint.updateMany({
      where: { id: complaint.id, status: complaint.status, ownerUserId: complaint.ownerUserId },
      data: { componentId: owner ? highest[0]!.component.id : complaint.componentId, ownerComponentId: highest[0]!.component.id, ownerUserId: owner.userId, ownedByCcm: false, status: "Assigned", updatedAt: now },
    });
    if (updated.count !== 1) throw new AppError(409, "COMPLAINT_CHANGED", "The complaint changed. Refresh and try again.");
    await appendTimeline(tx, { complaintId: complaint.id, userId: user.id, actorRole: actorRole(user, complaint), type: "shared", fromValue: complaint.componentId, toValue: ids.join(","), note: `Shared with ${components.filter((component) => component.id !== complaint.componentId).map(({ name }) => name).join(", ")}` });
    await recordAnalytics(tx, "complaint_shared", { component_count: components.length });
    await createInAppNotifications(tx, [...new Set([...await getParticipantIds(tx, complaint.id), ...componentOwners.map(({ senior }) => senior.userId)])].map((userId) => ({ userId, complaintId: complaint.id, type: "complaint_shared" })));
    await createInAppNotifications(tx, (await getAnonymousParticipantIds(tx, complaint.id)).map((userId) => ({ userId, complaintId: complaint.id, type: "identity_reselection_required" })));
    return {};
  }, { timeout: 8_000, isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  return result;
}
