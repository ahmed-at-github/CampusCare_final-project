import assert from "node:assert/strict";
import test from "node:test";
import { prisma } from "../db/client.js";
import type { SessionUser } from "../types/auth.js";
import { resolveComplaintAccess } from "./access.js";
import { delegateComplaint, escalateComplaint, forwardComplaint, getOwnershipOptions, reassignComplaintTask, shareComplaint } from "./ownership.js";

const nonce = `${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
const createdComplaintIds: string[] = [];
const createdUserIds: string[] = [];
let layerId = "";
let administrationLayerId = "";
let createdAcademicLayer = false;
let createdAdministrationLayer = false;
let componentIds: string[] = [];
let componentMembersCreated = false;
const testDatabaseAvailable = await prisma.$connect().then(() => true).catch(() => false);
await prisma.$disconnect();

function session(user: { id: string; email: string; name: string }, componentNames: string[] = [], memberRoles: ("resolver" | "senior_resolver")[] = []): SessionUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    systemRole: "user",
    viewRole: "Owner",
    componentNames,
    department: null,
    faculty: null,
    isActive: true,
    memberRoles,
  };
}

test("ownership workflow enforces delegation rules, access changes, timeline events, and notifications", { skip: testDatabaseAvailable ? false : "test database is unavailable" }, async () => {
  try {
    await prisma.$connect();
    const existingAcademicLayer = await prisma.layer.findUnique({ where: { name: "Academic" } });
    const layer = existingAcademicLayer ?? await prisma.layer.create({ data: { name: "Academic" } });
    createdAcademicLayer = !existingAcademicLayer;
    layerId = layer.id;
    const existingAdministrationLayer = await prisma.layer.findUnique({ where: { name: "Administration" } });
    const administrationLayer = existingAdministrationLayer ?? await prisma.layer.create({ data: { name: "Administration" } });
    createdAdministrationLayer = !existingAdministrationLayer;
    administrationLayerId = administrationLayer.id;
    const faculty = await prisma.component.create({ data: { layerId, name: `Faculty ${nonce}`, rankLevel: 20 } });
    const department = await prisma.component.create({ data: { layerId, name: `Department ${nonce}`, rankLevel: 10, parentComponentId: faculty.id } });
    const other = await prisma.component.create({ data: { layerId, name: `Other ${nonce}`, rankLevel: 30 } });
    const administration = await prisma.component.create({ data: { layerId: administrationLayerId, name: `Administration ${nonce}`, rankLevel: 15 } });
    componentIds = [department.id, faculty.id, other.id, administration.id];
    const users = await Promise.all(["owner", "resolver", "faculty-owner", "other-owner", "student", "other-resolver"].map(async (key) => {
      const user = await prisma.user.create({ data: { email: `f10-${key}-${nonce}@example.test`, name: `F10 ${key}`, passwordHash: "not-a-real-password-hash" } });
      createdUserIds.push(user.id);
      return [key, user] as const;
    }));
    const actors = Object.fromEntries(users) as Record<string, { id: string; email: string; name: string }>;
    await prisma.componentMember.createMany({ data: [
      { componentId: department.id, userId: actors.owner!.id, memberRole: "senior_resolver", title: "Department Head" },
      { componentId: department.id, userId: actors.resolver!.id, memberRole: "resolver", title: "Department Resolver" },
      { componentId: faculty.id, userId: actors["faculty-owner"]!.id, memberRole: "senior_resolver", title: "Dean" },
      { componentId: faculty.id, userId: actors.resolver!.id, memberRole: "resolver", title: "Faculty Resolver" },
      { componentId: other.id, userId: actors["other-owner"]!.id, memberRole: "senior_resolver", title: "Council Chair" },
      { componentId: administration.id, userId: actors["other-owner"]!.id, memberRole: "senior_resolver", title: "Administration Chair" },
      { componentId: other.id, userId: actors["other-resolver"]!.id, memberRole: "resolver", title: "Council Resolver" },
    ] });
    componentMembersCreated = true;

    async function createComplaint(trackingSuffix: string, isAnonymous = false) {
      const complaint = await prisma.complaint.create({ data: {
        trackingId: `F10-${nonce}-${trackingSuffix}`,
        category: "Academic",
        originalComponentId: department.id,
        componentId: department.id,
        description: "Feature 10 transactional ownership integration fixture.",
        priority: "Medium",
        status: "Triaged",
        dueDate: new Date(Date.now() + 86_400_000),
        ownerUserId: actors.owner!.id,
        ownerComponentId: department.id,
        isAnonymous,
      } });
      createdComplaintIds.push(complaint.id);
      const participant = await prisma.complaintParticipant.create({ data: { complaintId: complaint.id, userId: actors.student!.id, kind: "complainer", isAnonymous } });
      if (isAnonymous) await prisma.identityRevealGrant.create({ data: { participantId: participant.id, resolverUserId: actors.resolver!.id, status: "granted" } });
      return complaint;
    }

    const owner = session(actors.owner!, [`Department ${nonce}`], ["senior_resolver"]);
    const priorResolver = session(actors.resolver!, [`Department ${nonce}`], ["resolver"]);
    const student = session(actors.student!);

    const delegatedCase = await createComplaint("DELEGATE");
    await assert.rejects(delegateComplaint(owner, delegatedCase.trackingId, { resolverId: actors.resolver!.id }), (error: unknown) => error instanceof Error && "status" in error && error.status === 403);
    assert.equal(await prisma.complaintTask.count({ where: { complaintId: delegatedCase.id } }), 0);
    await prisma.delegationRule.create({ data: { componentId: department.id, fromMemberRole: "senior_resolver", toMemberRole: "resolver" } });
    await prisma.delegationRule.create({ data: { componentId: faculty.id, fromMemberRole: "senior_resolver", toMemberRole: "resolver" } });
    await delegateComplaint(owner, delegatedCase.trackingId, { resolverId: actors.resolver!.id });
    assert.equal((await prisma.complaint.findUniqueOrThrow({ where: { id: delegatedCase.id }, select: { status: true } })).status, "Assigned");
    assert.equal(await prisma.complaintTask.count({ where: { complaintId: delegatedCase.id, assignedResolverId: actors.resolver!.id } }), 1);

    const forwardedCase = await createComplaint("FORWARD");
    await prisma.complaintTask.create({ data: { complaintId: forwardedCase.id, componentId: department.id, assignedResolverId: actors.resolver!.id } });
    await forwardComplaint(owner, forwardedCase.trackingId, { componentId: other.id });
    await assert.rejects(resolveComplaintAccess(owner, forwardedCase.id), (error: unknown) => error instanceof Error && "status" in error && error.status === 404);
    await assert.rejects(resolveComplaintAccess(priorResolver, forwardedCase.id), (error: unknown) => error instanceof Error && "status" in error && error.status === 404);
    assert.equal((await resolveComplaintAccess(session(actors["other-owner"]!, [`Other ${nonce}`], ["senior_resolver"]), forwardedCase.id)).canOwnerAct, true);
    assert.equal(await prisma.complaintTask.count({ where: { complaintId: forwardedCase.id } }), 0);
    assert.equal(await prisma.complaintTimelineEvent.count({ where: { complaintId: forwardedCase.id, type: "forwarded" } }), 1);
    assert.equal(await prisma.notification.count({ where: { complaintId: forwardedCase.id, type: "complaint_forwarded", userId: { in: [actors["other-owner"]!.id, actors.student!.id] } } }), 2);

    const crossCategoryForwardCase = await createComplaint("CROSS_CATEGORY_FORWARD");
    await assert.rejects(forwardComplaint(owner, crossCategoryForwardCase.trackingId, { componentId: administration.id }), (error: unknown) => error instanceof Error && "status" in error && error.status === 400);
    assert.equal((await prisma.complaint.findUniqueOrThrow({ where: { id: crossCategoryForwardCase.id }, select: { componentId: true } })).componentId, department.id);

    const escalatedCase = await createComplaint("ESCALATE");
    await prisma.complaintTask.create({ data: { complaintId: escalatedCase.id, componentId: department.id, assignedResolverId: actors.resolver!.id } });
    await escalateComplaint(owner, escalatedCase.trackingId);
    const previousOwnerAccess = await resolveComplaintAccess(owner, escalatedCase.id);
    assert.equal(previousOwnerAccess.canRead, true);
    assert.equal(previousOwnerAccess.canOwnerAct, false);
    assert.equal(previousOwnerAccess.canWriteTask("old-task"), false);
    await assert.rejects(resolveComplaintAccess(priorResolver, escalatedCase.id), (error: unknown) => error instanceof Error && "status" in error && error.status === 404);
    assert.equal(await prisma.complaintTimelineEvent.count({ where: { complaintId: escalatedCase.id, type: "escalated" } }), 1);
    assert.equal(await prisma.notification.count({ where: { complaintId: escalatedCase.id, type: "complaint_escalated", userId: { in: [actors["faculty-owner"]!.id, actors.student!.id] } } }), 2);
    await assert.rejects(escalateComplaint(session(actors["faculty-owner"]!, [`Faculty ${nonce}`], ["senior_resolver"]), escalatedCase.trackingId), (error: unknown) => error instanceof Error && "status" in error && error.status === 409);

    const sharedCase = await createComplaint("SHARE", true);
    const options = await getOwnershipOptions(owner, sharedCase.trackingId);
    assert.equal(options.components.some((component) => component.id === administration.id && component.category === "Administration"), true);
    await shareComplaint(owner, sharedCase.trackingId, { componentIds: [faculty.id, administration.id] });
    const sharedTasks = await prisma.complaintTask.findMany({ where: { complaintId: sharedCase.id }, select: { componentId: true, assignedResolverId: true, id: true } });
    assert.equal(sharedTasks.length, 3);
    assert.equal(sharedTasks.find((task) => task.componentId === department.id)?.assignedResolverId, actors.owner!.id);
    assert.equal(sharedTasks.find((task) => task.componentId === faculty.id)?.assignedResolverId, actors["faculty-owner"]!.id);
    assert.equal(sharedTasks.find((task) => task.componentId === administration.id)?.assignedResolverId, actors["other-owner"]!.id);
    assert.equal((await prisma.complaint.findUniqueOrThrow({ where: { id: sharedCase.id }, select: { category: true } })).category, "Academic");
    const assignedOwner = await resolveComplaintAccess(session(actors["faculty-owner"]!, [`Faculty ${nonce}`], ["senior_resolver"]), sharedCase.id);
    const facultyTask = sharedTasks.find((task) => task.componentId === faculty.id)!;
    const departmentTask = sharedTasks.find((task) => task.componentId === department.id)!;
    assert.equal(assignedOwner.canOwnerAct, true);
    assert.equal(assignedOwner.canWriteTask(facultyTask.id), true);
    assert.equal(assignedOwner.canWriteTask(departmentTask.id), false);
    await prisma.delegationRule.delete({ where: { componentId_fromMemberRole_toMemberRole: { componentId: department.id, fromMemberRole: "senior_resolver", toMemberRole: "resolver" } } });
    await reassignComplaintTask(session(actors["faculty-owner"]!, [`Faculty ${nonce}`], ["senior_resolver"]), sharedCase.trackingId, facultyTask.id, { resolverId: actors.resolver!.id });
    const reassignedResolverAccess = await resolveComplaintAccess(priorResolver, sharedCase.id);
    assert.equal(reassignedResolverAccess.canWriteTask(facultyTask.id), true);
    assert.equal(reassignedResolverAccess.canWriteTask(departmentTask.id), false);
    const departmentResolverAccess = await resolveComplaintAccess(priorResolver, sharedCase.id);
    assert.equal(departmentResolverAccess.canWriteTask(departmentTask.id), false);
    assert.equal(departmentResolverAccess.canRead, true);
    const grant = await prisma.identityRevealGrant.findFirstOrThrow({ where: { participant: { complaintId: sharedCase.id } } });
    assert.equal(grant.status, "pending");
    assert.equal(grant.resolverUserId, null);
    assert.equal(await prisma.complaintTimelineEvent.count({ where: { complaintId: sharedCase.id, type: "shared" } }), 1);
    assert.equal(await prisma.notification.count({ where: { complaintId: sharedCase.id, type: "complaint_shared", userId: { in: [actors["faculty-owner"]!.id, actors.owner!.id, actors["other-owner"]!.id, actors.student!.id] } } }), 4);
    assert.equal(await prisma.notification.count({ where: { complaintId: sharedCase.id, type: "identity_reselection_required", userId: actors.student!.id } }), 1);

    assert.equal(await resolveComplaintAccess(student, sharedCase.id).then((access) => access.canRead), true);

    const crossCategoryOwnerCase = await createComplaint("CROSS_CATEGORY_OWNER");
    await shareComplaint(owner, crossCategoryOwnerCase.trackingId, { componentIds: [administration.id] });
    const crossCategoryResult = await prisma.complaint.findUniqueOrThrow({ where: { id: crossCategoryOwnerCase.id }, select: { category: true, componentId: true, ownerComponentId: true, ownerUserId: true } });
    assert.equal(crossCategoryResult.category, "Academic");
    assert.equal(crossCategoryResult.componentId, administration.id);
    assert.equal(crossCategoryResult.ownerComponentId, administration.id);
    assert.equal(crossCategoryResult.ownerUserId, actors["other-owner"]!.id);
  } finally {
    if (createdComplaintIds.length) await prisma.complaint.deleteMany({ where: { id: { in: createdComplaintIds } } });
    if (componentMembersCreated) await prisma.componentMember.deleteMany({ where: { componentId: { in: componentIds } } });
    if (componentIds.length) await prisma.delegationRule.deleteMany({ where: { componentId: { in: componentIds } } });
    if (componentIds.length) await prisma.component.deleteMany({ where: { id: { in: componentIds } } });
    if (createdUserIds.length) await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    if (createdAcademicLayer && layerId) await prisma.layer.delete({ where: { id: layerId } });
    if (createdAdministrationLayer && administrationLayerId) await prisma.layer.delete({ where: { id: administrationLayerId } });
    await prisma.$disconnect();
  }
});
