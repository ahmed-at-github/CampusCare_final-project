import { randomBytes } from "node:crypto";
import argon2 from "argon2";
import { Prisma } from "@prisma/client";
import { COMPLAINT_STATUS } from "@cmp3/shared";
import { prisma } from "../db/client.js";
import { createInAppNotifications } from "./notifications.js";
import { pruneResponsibleViewers, revokeIneligibleResponsibleViewersForUser } from "./responsibleViewers.js";
import { config } from "../config.js";
import { AppError } from "../middleware/errors.js";

type Tx = Prisma.TransactionClient;
const openStatuses = ["Submitted", "Triaged", "Assigned", "InProgress", "NeedsInfoFromStudent", "ResolutionProposed", "Reopened", "Appealed"] as const;
const transactionOptions = { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 10_000 };

async function serializable<T>(action: (tx: Tx) => Promise<T>): Promise<T> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try { return await prisma.$transaction(action, transactionOptions); }
    catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") || attempt === 2) throw error;
      await new Promise((resolve) => setTimeout(resolve, 20 * (attempt + 1)));
    }
  }
  throw new Error("Transaction retry limit reached");
}

function conflict(message: string): never { throw new AppError(409, "ADMIN_CONFLICT", message); }
function missing(): never { throw new AppError(404, "NOT_FOUND", "The record is unavailable"); }
async function requireAdmin(actorId: string) {
  const actor = await prisma.user.findUnique({ where: { id: actorId }, select: { systemRole: true, isActive: true } });
  if (!actor?.isActive || actor.systemRole !== "admin") throw new AppError(403, "FORBIDDEN", "Only Admin can manage the directory");
}

async function activeWork(tx: Tx, userId: string) {
  const [tasks, grants] = await Promise.all([
    tx.complaintTask.count({ where: { assignedResolverId: userId, complaint: { status: { in: [...openStatuses] } } } }),
    tx.identityRevealGrant.count({ where: { resolverUserId: userId, status: "granted", participant: { complaint: { status: { in: [...openStatuses] } } } } }),
  ]);
  if (tasks || grants) conflict(`Resolve ${tasks} active task assignment(s) and ${grants} identity grant(s) before changing this user`);
}

async function ownedOpenCases(tx: Tx, userId: string, componentId?: string) {
  return tx.complaint.count({ where: { ownerUserId: userId, ...(componentId ? { ownerComponentId: componentId } : {}), status: { in: [...openStatuses] } } });
}

async function assertUserChangeAllowed(tx: Tx, userId: string) {
  await activeWork(tx, userId);
  if (await ownedOpenCases(tx, userId)) conflict("Handover this user's open cases before changing their access");
}

export async function adminSnapshot(actorId: string) {
  await requireAdmin(actorId);
  const [layers, components, members, rules, users, complaints] = await Promise.all([
    prisma.layer.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.component.findMany({ orderBy: [{ rankLevel: "desc" }, { name: "asc" }], select: { id: true, name: true, layerId: true, parentComponentId: true, rankLevel: true, _count: { select: { currentComplaints: true, ownedComplaints: true, originalComplaints: true, tasks: true, departmentUsers: true, facultyUsers: true } } } }),
    prisma.componentMember.findMany({ select: { id: true, userId: true, componentId: true, memberRole: true, title: true, isAppealsReviewer: true } }),
    prisma.delegationRule.findMany({ select: { id: true, componentId: true, fromMemberRole: true, toMemberRole: true } }),
    prisma.user.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, email: true, systemRole: true, departmentComponentId: true, facultyComponentId: true, isActive: true } }),
    prisma.complaint.findMany({ where: { status: { in: [...openStatuses] }, ownerComponentId: { not: null }, ownedByCcm: false }, select: { id: true, trackingId: true, ownerUserId: true, ownerComponentId: true, status: true, dueDate: true } }),
  ]);
  const userById = new Map(users.map((user) => [user.id, user]));
  const seniorKeys = new Set(members.filter((member) => member.memberRole === "senior_resolver").map((member) => `${member.componentId}:${member.userId}`));
  const vacantCases = complaints.filter((complaint) => !complaint.ownerUserId || !userById.get(complaint.ownerUserId)?.isActive || !seniorKeys.has(`${complaint.ownerComponentId}:${complaint.ownerUserId}`))
    .map(({ id, trackingId, ownerComponentId, status, dueDate }) => ({ id, trackingId, componentId: ownerComponentId!, status: status === "InProgress" ? COMPLAINT_STATUS.IN_PROGRESS : status === "NeedsInfoFromStudent" ? COMPLAINT_STATUS.NEEDS_INFO : status === "ResolutionProposed" ? COMPLAINT_STATUS.RESOLUTION_PROPOSED : status, dueDate: dueDate?.toISOString() ?? null }));
  return {
    layers,
    components: components.map(({ _count, parentComponentId, rankLevel, ...component }) => ({ ...component, parentId: parentComponentId, rank: rankLevel, hasCases: Object.values(_count).some(Boolean) })),
    members: members.map(({ memberRole, isAppealsReviewer, ...member }) => ({ ...member, role: memberRole, appealsReviewer: isAppealsReviewer })),
    rules: rules.map(({ fromMemberRole, toMemberRole, ...rule }) => ({ ...rule, from: fromMemberRole, to: toMemberRole })),
    users: users.map(({ systemRole, departmentComponentId, facultyComponentId, isActive, ...user }) => ({ ...user, role: systemRole, departmentId: departmentComponentId ?? "", facultyId: facultyComponentId ?? "", active: isActive })),
    vacantCases,
  };
}

export async function saveComponent(actorId: string, id: string | null, input: { name: string; layerId: string; parentId: string | null; rank: number }) {
  await requireAdmin(actorId);
  if (!input.name.trim() || !Number.isInteger(input.rank) || input.rank < 1) throw new AppError(400, "INVALID_COMPONENT", "Enter a name and positive rank level");
  return serializable(async (tx) => {
    const layer = await tx.layer.findUnique({ where: { id: input.layerId }, select: { id: true } });
    if (!layer) throw new AppError(400, "INVALID_LAYER", "Choose an existing layer");
    const current = id ? await tx.component.findUnique({ where: { id }, select: { layerId: true } }) : null;
    if (id && !current) missing();
    if (current && current.layerId !== input.layerId && await componentUsed(tx, id!)) conflict("This component is in use. Keep its layer");
    let ancestor = input.parentId;
    while (ancestor) {
      if (ancestor === id) conflict("A component cannot be its own ancestor");
      const parent = await tx.component.findUnique({ where: { id: ancestor }, select: { layerId: true, rankLevel: true, parentComponentId: true } });
      if (!parent || parent.layerId !== input.layerId || parent.rankLevel <= input.rank) conflict("Choose a higher-ranked parent in the same layer");
      ancestor = parent.parentComponentId;
    }
    if (id && await tx.component.count({ where: { parentComponentId: id, rankLevel: { gte: input.rank } } })) conflict("Raise this rank above its child components first");
    try {
      const data = { name: input.name.trim(), layerId: input.layerId, parentComponentId: input.parentId, rankLevel: input.rank };
      return id ? await tx.component.update({ where: { id }, data, select: { id: true } }) : await tx.component.create({ data, select: { id: true } });
    } catch (error) { return translatePrisma(error, "This layer already has a component with that name"); }
  });
}

async function componentUsed(tx: Tx, id: string) {
  const [a, b, c, d, e, f] = await Promise.all([
    tx.complaint.count({ where: { componentId: id } }), tx.complaint.count({ where: { originalComponentId: id } }),
    tx.complaint.count({ where: { ownerComponentId: id } }), tx.complaintTask.count({ where: { componentId: id } }),
    tx.user.count({ where: { OR: [{ departmentComponentId: id }, { facultyComponentId: id }] } }),
    tx.component.count({ where: { parentComponentId: id } }),
  ]);
  return a + b + c + d + e + f > 0;
}

export async function deleteComponent(actorId: string, id: string) {
  await requireAdmin(actorId);
  return serializable(async (tx) => {
    if (await componentUsed(tx, id) || await tx.componentMember.count({ where: { componentId: id } })) conflict("This component has related cases, users, members, or children");
    try { await tx.component.delete({ where: { id } }); } catch (error) { translatePrisma(error, "This component is still in use"); }
    return { ok: true };
  });
}

export async function saveMember(actorId: string, id: string | null, input: { userId: string; componentId: string; role: "resolver" | "senior_resolver"; title: string }) {
  await requireAdmin(actorId);
  if (!input.title.trim()) throw new AppError(400, "INVALID_MEMBER", "Enter a member title");
  return serializable(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: input.userId }, select: { systemRole: true, isActive: true } });
    if (!user?.isActive || user.systemRole === "admin") conflict("Choose an active non-Admin user");
    const current = id ? await tx.componentMember.findUnique({ where: { id }, select: { userId: true, componentId: true, memberRole: true, isAppealsReviewer: true } }) : null;
    if (id && !current) missing();
    if (current && (current.userId !== input.userId || current.componentId !== input.componentId || current.memberRole !== input.role)) {
      if (current.isAppealsReviewer) conflict("Designate another appeals reviewer first");
      if (await ownedOpenCases(tx, current.userId, current.componentId)) conflict("Handover this member's open cases first");
      await activeWork(tx, current.userId);
    }
    if (input.role === "senior_resolver" && await tx.componentMember.count({ where: { componentId: input.componentId, memberRole: "senior_resolver", ...(id ? { id: { not: id } } : {}) } })) conflict("This component already has a Senior Resolver. Use Handover");
    try {
      const data = { userId: input.userId, componentId: input.componentId, memberRole: input.role, title: input.title.trim() };
      const saved = id ? await tx.componentMember.update({ where: { id }, data, select: { id: true } }) : await tx.componentMember.create({ data, select: { id: true } });
      if (current && (current.userId !== input.userId || current.componentId !== input.componentId)) await revokeIneligibleResponsibleViewersForUser(tx, current.userId);
      return saved;
    } catch (error) { return translatePrisma(error, "This membership already exists or is invalid"); }
  });
}

export async function deleteMember(actorId: string, id: string) {
  await requireAdmin(actorId);
  return serializable(async (tx) => {
    const member = await tx.componentMember.findUnique({ where: { id }, select: { userId: true, componentId: true, isAppealsReviewer: true } });
    if (!member) missing();
    if (member.isAppealsReviewer) conflict("Designate another appeals reviewer first");
    if (await ownedOpenCases(tx, member.userId, member.componentId)) conflict("Handover this member's open cases first");
    await activeWork(tx, member.userId);
    await tx.componentMember.delete({ where: { id } });
    await revokeIneligibleResponsibleViewersForUser(tx, member.userId);
    return { ok: true };
  });
}

export async function saveRule(actorId: string, id: string | null, input: { componentId: string; from: "resolver" | "senior_resolver"; to: "resolver" | "senior_resolver" }) {
  await requireAdmin(actorId);
  if (input.from === input.to) throw new AppError(400, "INVALID_RULE", "Choose two different roles");
  try {
    const data = { componentId: input.componentId, fromMemberRole: input.from, toMemberRole: input.to };
    return id ? await prisma.delegationRule.update({ where: { id }, data, select: { id: true } }) : await prisma.delegationRule.create({ data, select: { id: true } });
  } catch (error) { return translatePrisma(error, "This delegation rule already exists or is invalid"); }
}

export async function deleteRule(actorId: string, id: string) {
  await requireAdmin(actorId);
  try { await prisma.delegationRule.delete({ where: { id } }); } catch (error) { translatePrisma(error, "The rule is unavailable"); }
  return { ok: true };
}

export async function designateReviewer(actorId: string, memberId: string) {
  await requireAdmin(actorId);
  return serializable(async (tx) => {
    const member = await tx.componentMember.findUnique({ where: { id: memberId }, select: { user: { select: { isActive: true, systemRole: true } } } });
    if (!member) missing();
    if (!member.user.isActive || member.user.systemRole === "admin") conflict("Choose an active component member");
    await tx.componentMember.updateMany({ where: { isAppealsReviewer: true }, data: { isAppealsReviewer: false } });
    await tx.componentMember.update({ where: { id: memberId }, data: { isAppealsReviewer: true } });
    return { ok: true };
  });
}

export async function saveUser(actorId: string, id: string | null, input: { name: string; email: string; role: "user" | "ccm" | "admin"; departmentId: string | null; facultyId: string | null; active: boolean; password?: string; generatePassword?: boolean }) {
  await requireAdmin(actorId);
  const email = input.email.trim().toLowerCase();
  if (!input.name.trim() || !/^[^\s@]+@[^\s@]+$/.test(email) || !config.INSTITUTIONAL_EMAIL_DOMAINS.includes(email.split("@")[1] ?? "")) throw new AppError(400, "INVALID_USER", "Enter a name and institutional email");
  if (!id && !input.generatePassword && (!input.password || input.password.length < 12)) throw new AppError(400, "INVALID_PASSWORD", "Enter an initial password of at least 12 characters or generate one");
  const generatedPassword = !id && input.generatePassword ? randomBytes(24).toString("base64url") : null;
  if (id && (input.password || input.generatePassword)) throw new AppError(400, "INVALID_PASSWORD", "Password changes are unavailable in this form");
  const password = generatedPassword ?? input.password;
  const passwordHash = password ? await argon2.hash(password, { type: argon2.argon2id }) : null;
  return serializable(async (tx) => {
    if (input.departmentId) {
      const department = await tx.component.findUnique({ where: { id: input.departmentId }, select: { parentComponentId: true, layer: { select: { name: true } } } });
      if (!department || department.layer.name !== "Academic" || department.parentComponentId !== input.facultyId) conflict("Choose the department's parent faculty as the affiliation");
    }
    if (input.facultyId) {
      const faculty = await tx.component.findUnique({ where: { id: input.facultyId }, select: { parentComponentId: true, layer: { select: { name: true } } } });
      if (!faculty || faculty.layer.name !== "Academic" || faculty.parentComponentId) conflict("Choose an Academic faculty");
    }
    if (id) {
      const current = await tx.user.findUnique({ where: { id }, select: { systemRole: true, isActive: true } });
      if (!current) missing();
      if ((current.isActive && !input.active) || (current.systemRole !== input.role && input.role === "admin")) await assertUserChangeAllowed(tx, id);
      if (input.role === "admin" && await tx.componentMember.count({ where: { userId: id } })) conflict("Remove component memberships before making this user Admin");
      if (!input.active && await tx.componentMember.count({ where: { userId: id, isAppealsReviewer: true } })) conflict("Designate another appeals reviewer first");
    }
    try {
      const data = { name: input.name.trim(), email: input.email.trim().toLowerCase(), systemRole: input.role, departmentComponentId: input.departmentId, facultyComponentId: input.facultyId, isActive: input.active, ...(passwordHash ? { passwordHash } : {}) };
      const user = id ? await tx.user.update({ where: { id }, data, select: { id: true } }) : await tx.user.create({ data: { ...data, passwordHash: passwordHash! }, select: { id: true } });
      if (id && !input.active) await revokeIneligibleResponsibleViewersForUser(tx, id);
      return { ...user, generatedPassword };
    } catch (error) { return translatePrisma(error, "This email is already in use or the role is not allowed"); }
  });
}

async function resetCase(tx: Tx, complaint: { id: string; trackingId: string; ownerUserId: string | null; ownerComponentId: string | null }, targetId: string, actorId: string) {
  const updated = await tx.complaint.updateMany({ where: { id: complaint.id, ownerUserId: complaint.ownerUserId, status: { in: [...openStatuses] } }, data: { ownerUserId: targetId, status: "Triaged", resumeStatus: null } });
  if (updated.count !== 1) conflict("The case changed. Refresh and try again");
  await tx.complaintTask.deleteMany({ where: { complaintId: complaint.id } });
  const currentComponent = await tx.complaint.findUnique({ where: { id: complaint.id }, select: { componentId: true } });
  await pruneResponsibleViewers(tx, complaint.id, currentComponent?.componentId ? [currentComponent.componentId] : []);
  await tx.complaintViewer.deleteMany({ where: { complaintId: complaint.id, reason: { in: ["shared", "escalated_from"] } } });
  await tx.identityRevealGrant.updateMany({ where: { status: { in: ["pending", "granted"] }, participant: { complaintId: complaint.id, isAnonymous: true } }, data: { resolverUserId: null, status: "pending" } });
  await tx.complaintTimelineEvent.create({ data: { complaintId: complaint.id, actorId, actorRole: "Admin", type: "owner_reassigned", fromValue: complaint.ownerUserId ? "Previous owner" : "Vacant owner", toValue: "New owner" } });
  await tx.analyticsEvent.create({ data: { name: "complaint_owner_reassigned", properties: {} } });
  const participants = await tx.complaintParticipant.findMany({ where: { complaintId: complaint.id }, select: { userId: true, isAnonymous: true } });
  const recipients = [...new Set([targetId, ...participants.map((item) => item.userId)])];
  await createInAppNotifications(tx, recipients.map((userId) => ({ userId, complaintId: complaint.id, type: "owner_reassigned" })));
  const anonymous = participants.filter((item) => item.isAnonymous).map((item) => item.userId);
  await createInAppNotifications(tx, anonymous.map((userId) => ({ userId, complaintId: complaint.id, type: "identity_reselection_required" })));
}

export async function reassignVacantOwner(actorId: string, trackingId: string, targetId: string) {
  await requireAdmin(actorId);
  return serializable(async (tx) => {
    const complaint = await tx.complaint.findUnique({ where: { trackingId }, select: { id: true, trackingId: true, status: true, ownerUserId: true, ownerComponentId: true, ownedByCcm: true } });
    if (!complaint || !complaint.ownerComponentId || complaint.ownedByCcm || !openStatuses.includes(complaint.status as typeof openStatuses[number])) missing();
    const owner = complaint.ownerUserId ? await tx.user.findUnique({ where: { id: complaint.ownerUserId }, select: { isActive: true } }) : null;
    const membership = complaint.ownerUserId ? await tx.componentMember.findUnique({ where: { componentId_userId: { componentId: complaint.ownerComponentId, userId: complaint.ownerUserId } }, select: { memberRole: true } }) : null;
    if (owner?.isActive && membership?.memberRole === "senior_resolver") conflict("This case still has an active Owner. Use Handover");
    const target = await tx.componentMember.findUnique({ where: { componentId_userId: { componentId: complaint.ownerComponentId, userId: targetId } }, select: { memberRole: true, user: { select: { isActive: true } } } });
    if (!target?.user.isActive || target.memberRole !== "senior_resolver") conflict("Choose an active Senior Resolver in this case's owner component");
    await resetCase(tx, complaint, targetId, actorId);
    return { ok: true };
  });
}

export async function handoverSeniorResolver(actorId: string, memberId: string, replacementMemberId: string) {
  await requireAdmin(actorId);
  return serializable(async (tx) => {
    const [former, replacement] = await Promise.all([
      tx.componentMember.findUnique({ where: { id: memberId }, select: { id: true, userId: true, componentId: true, memberRole: true, isAppealsReviewer: true } }),
      tx.componentMember.findUnique({ where: { id: replacementMemberId }, select: { id: true, userId: true, componentId: true, memberRole: true, user: { select: { isActive: true, systemRole: true } } } }),
    ]);
    if (!former || former.memberRole !== "senior_resolver" || !replacement || replacement.componentId !== former.componentId || replacement.id === former.id || !replacement.user.isActive || replacement.user.systemRole === "admin") conflict("Choose another active Resolver in this component");
    if (former.isAppealsReviewer) conflict("Designate another appeals reviewer before handover");
    await tx.componentMember.update({ where: { id: former.id }, data: { memberRole: "resolver" } });
    await tx.componentMember.update({ where: { id: replacement.id }, data: { memberRole: "senior_resolver" } });
    const cases = await tx.complaint.findMany({ where: { ownerUserId: former.userId, ownerComponentId: former.componentId, status: { in: [...openStatuses] } }, select: { id: true, trackingId: true, ownerUserId: true, ownerComponentId: true } });
    for (const complaint of cases) await resetCase(tx, complaint, replacement.userId, actorId);
    return { ok: true, count: cases.length };
  });
}

function translatePrisma(error: unknown, message: string): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002" || error.code === "P2003" || error.code === "P2014") conflict(message);
    if (error.code === "P2025") missing();
    if (error.code === "P2034") conflict("The directory changed. Refresh and try again");
  }
  throw error;
}
