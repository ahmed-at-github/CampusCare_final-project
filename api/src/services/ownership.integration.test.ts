import assert from "node:assert/strict";
import test from "node:test";
import { complaintDetailResponseSchema, complaintListResponseSchema } from "@cmp3/shared";
import { prisma } from "../db/client.js";
import type { SessionUser } from "../types/auth.js";
import { resolveComplaintAccess } from "./access.js";
import { delegateComplaint, escalateComplaint, forwardComplaint, getOwnerMergeCandidates, getOwnershipOptions, mergeComplaint, reassignComplaintTask, shareComplaint } from "./ownership.js";
import { getCcmQueue, getCcmRoutedMetadata, setCcmPriority } from "./ccm.js";
import { applyComplaintTransition } from "./transitions.js";
import { submitComplaint } from "./submission.js";
import { getComplaintDetail, getComplaintIdentity, listComplaints } from "./complaintReads.js";
import { setIdentityGrant } from "./identityGrants.js";
import { notifyOverdueCases } from "./overdueNotifications.js";

const nonce = `${Date.now().toString(36)}-${Math.floor(Math.random() * 1_000_000).toString(36)}`;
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
    const users = await Promise.all(["owner", "resolver", "faculty-owner", "other-owner", "student", "survivor-student", "other-resolver", "ccm"].map(async (key) => {
      const user = await prisma.user.create({ data: { email: `f10-${key}-${nonce}@example.test`, name: `F10 ${key}`, passwordHash: "not-a-real-password-hash", systemRole: key === "ccm" ? "ccm" : "user" } });
      createdUserIds.push(user.id);
      return [key, user] as const;
    }));
    const actors = Object.fromEntries(users) as Record<string, { id: string; email: string; name: string }>;
    await prisma.componentMember.createMany({ data: [
      { componentId: department.id, userId: actors.owner!.id, memberRole: "senior_resolver", title: "Department Head" },
      { componentId: department.id, userId: actors.resolver!.id, memberRole: "resolver", title: "Department Resolver" },
      { componentId: department.id, userId: actors["other-resolver"]!.id, memberRole: "resolver", title: "Second Department Resolver" },
      { componentId: faculty.id, userId: actors["faculty-owner"]!.id, memberRole: "senior_resolver", title: "Dean" },
      { componentId: faculty.id, userId: actors.resolver!.id, memberRole: "resolver", title: "Faculty Resolver" },
      { componentId: other.id, userId: actors["other-owner"]!.id, memberRole: "senior_resolver", title: "Council Chair" },
      { componentId: administration.id, userId: actors["other-owner"]!.id, memberRole: "senior_resolver", title: "Administration Chair" },
      { componentId: other.id, userId: actors["other-resolver"]!.id, memberRole: "resolver", title: "Council Resolver" },
    ] });
    componentMembersCreated = true;

    async function createComplaint(trackingSuffix: string, isAnonymous = false, participantUserId = actors.student!.id) {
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
      const participant = await prisma.complaintParticipant.create({ data: { complaintId: complaint.id, userId: participantUserId, kind: "complainer", isAnonymous } });
      if (isAnonymous) await prisma.identityRevealGrant.create({ data: { participantId: participant.id, resolverUserId: actors.resolver!.id, status: "granted" } });
      return complaint;
    }

    const owner = session(actors.owner!, [`Department ${nonce}`], ["senior_resolver"]);
    const priorResolver = session(actors.resolver!, [`Department ${nonce}`], ["resolver"]);
    const student = session(actors.student!);
    const ccmUser: SessionUser = { ...session(actors.ccm!), systemRole: "ccm", viewRole: "CCM" };
    const adminUser: SessionUser = { ...session(actors.ccm!), systemRole: "admin", viewRole: "Admin" };

    const delegatedCase = await createComplaint("DELEGATE");
    await assert.rejects(delegateComplaint(owner, delegatedCase.trackingId, { resolverId: actors.resolver!.id }), (error: unknown) => error instanceof Error && "status" in error && error.status === 403);
    assert.equal(await prisma.complaintTask.count({ where: { complaintId: delegatedCase.id } }), 0);
    await prisma.delegationRule.create({ data: { componentId: department.id, fromMemberRole: "senior_resolver", toMemberRole: "resolver" } });
    await prisma.delegationRule.create({ data: { componentId: faculty.id, fromMemberRole: "senior_resolver", toMemberRole: "resolver" } });
    await delegateComplaint(owner, delegatedCase.trackingId, { resolverId: actors.resolver!.id });
    assert.equal((await prisma.complaint.findUniqueOrThrow({ where: { id: delegatedCase.id }, select: { status: true } })).status, "Assigned");
    assert.equal(await prisma.complaintTask.count({ where: { complaintId: delegatedCase.id, assignedResolverId: actors.resolver!.id } }), 1);

    // Custom deadlines use the same save-relative rule in Owner triage and both resume paths.
    const customCase = await createComplaint("CUSTOM");
    await prisma.complaint.update({ where: { id: customCase.id }, data: { status: "Submitted", priority: null, dueDate: null } });
    await assert.rejects(applyComplaintTransition(student, customCase.trackingId, { to: "Triaged", payload: { priority: "Custom", customDueDays: 2, customDueHours: 6 } }), (error: unknown) => error instanceof Error && "status" in error && error.status === 403);
    const beforeCustom = Date.now();
    const customTriage = await applyComplaintTransition(owner, customCase.trackingId, { to: "Triaged", payload: { priority: "Custom", customDueDays: 2, customDueHours: 6 } });
    assert.equal(customTriage.priority, "Custom");
    assert.ok(Date.parse(customTriage.dueDate!) >= beforeCustom + 54 * 3_600_000);
    assert.ok(Date.parse(customTriage.dueDate!) <= Date.now() + 54 * 3_600_000);
    const customDetail = complaintDetailResponseSchema.parse(await getComplaintDetail(owner, customCase.trackingId));
    assert.equal(customDetail.customDueDays, 2);
    assert.equal(customDetail.customDueHours, 6);
    assert.equal(complaintListResponseSchema.parse(await listComplaints(owner, { priority: "Custom" })).items.some((item) => item.id === customCase.id), true);
    for (const status of ["Reopened", "Appealed"] as const) {
      await prisma.complaint.update({ where: { id: customCase.id }, data: { status } });
      const beforeResume = Date.now();
      await applyComplaintTransition(owner, customCase.trackingId, { to: "In progress", payload: { priority: "Custom", customDueDays: 45, customDueHours: 3 } });
      const resumed = await prisma.complaint.findUniqueOrThrow({ where: { id: customCase.id } });
      assert.ok(resumed.dueDate!.getTime() >= beforeResume + (45 * 24 + 3) * 3_600_000);
      assert.equal(resumed.customDueDays, 45);
      await prisma.complaint.update({ where: { id: customCase.id }, data: { status } });
      await delegateComplaint(owner, customCase.trackingId, { resolverId: actors.resolver!.id, priority: "Custom", customDueDays: 0, customDueHours: 1 });
      const delegated = await prisma.complaint.findUniqueOrThrow({ where: { id: customCase.id }, include: { tasks: true } });
      assert.equal(delegated.tasks[0]!.dueDate!.getTime(), delegated.dueDate!.getTime());
      assert.equal(delegated.customDueDays, 0);
      assert.equal(delegated.customDueHours, 1);
    }
    await assert.rejects(applyComplaintTransition(priorResolver, customCase.trackingId, { to: "In progress", payload: { taskId: (await prisma.complaintTask.findFirstOrThrow({ where: { complaintId: customCase.id } })).id, priority: "High" } }), /Priority can only be set/);
    const customHistory = await prisma.complaintTimelineEvent.findMany({ where: { complaintId: customCase.id, type: "priority_changed" } });
    assert.equal(customHistory.length, 5);
    assert.ok(customHistory.every((event) => event.note?.includes("Due date:")));
    await forwardComplaint(owner, customCase.trackingId, { componentId: other.id });
    const customForwarded = await prisma.complaint.findUniqueOrThrow({ where: { id: customCase.id } });
    assert.equal(customForwarded.priority, "Custom");
    assert.equal(customForwarded.customDueHours, 1);

    const forwardedCase = await createComplaint("FORWARD");
    await prisma.complaintTask.create({ data: { complaintId: forwardedCase.id, componentId: department.id, assignedResolverId: actors.resolver!.id } });
    await forwardComplaint(owner, forwardedCase.trackingId, { componentId: other.id });
    assert.equal((await prisma.complaint.findUniqueOrThrow({ where: { id: forwardedCase.id }, select: { originalComponentId: true } })).originalComponentId, department.id);
    await assert.rejects(resolveComplaintAccess(owner, forwardedCase.id), (error: unknown) => error instanceof Error && "status" in error && error.status === 404);
    await assert.rejects(resolveComplaintAccess(priorResolver, forwardedCase.id), (error: unknown) => error instanceof Error && "status" in error && error.status === 404);
    assert.equal((await resolveComplaintAccess(session(actors["other-owner"]!, [`Other ${nonce}`], ["senior_resolver"]), forwardedCase.id)).canOwnerAct, true);
    assert.equal(await prisma.complaintTask.count({ where: { complaintId: forwardedCase.id } }), 0);
    assert.equal(await prisma.complaintTimelineEvent.count({ where: { complaintId: forwardedCase.id, type: "forwarded" } }), 1);
    assert.equal(await prisma.notification.count({ where: { complaintId: forwardedCase.id, type: "complaint_forwarded", userId: { in: [actors["other-owner"]!.id, actors.student!.id] } } }), 2);

    const notSureCase = await submitComplaint(student, {
      category: "Not sure", componentId: null,
      description: "This Feature 12 integration report follows the student submission path into CCM so the routing and ownership handoff can be verified end to end. Additional case details are included.",
      priorityHint: null, isAnonymous: true, identityResolverId: null, anonymityAcknowledged: true,
      publicOptIn: false, flaggedAlreadyRaised: false, attachmentIds: [],
    });
    createdComplaintIds.push(notSureCase.id);
    const notSureParticipant = await prisma.complaintParticipant.findUniqueOrThrow({ where: { complaintId_userId: { complaintId: notSureCase.id, userId: actors.student!.id } }, select: { id: true } });
    assert.equal((await getCcmQueue(ccmUser)).items.some((item) => item.trackingId === notSureCase.trackingId), true);
    const triagedCcmCase = await setCcmPriority(ccmUser, notSureCase.trackingId, { priority: "High" });
    assert.equal(triagedCcmCase.status, "Triaged");
    await assert.rejects(setCcmPriority(ccmUser, notSureCase.trackingId, { priority: "Custom", customDueDays: 0, customDueHours: 0 }), /valid priority/);
    const firstCustomCcm = await setCcmPriority(ccmUser, notSureCase.trackingId, { priority: "Custom", customDueDays: 40, customDueHours: 2 });
    const secondCustomCcm = await setCcmPriority(ccmUser, notSureCase.trackingId, { priority: "Custom", customDueDays: 41, customDueHours: 3 });
    assert.notEqual(firstCustomCcm.dueDate, secondCustomCcm.dueDate);
    assert.equal(await prisma.complaintTimelineEvent.count({ where: { complaintId: notSureCase.id, type: "priority_changed", fromValue: "Custom", toValue: "Custom" } }), 1);
    const ccmCustomRead = (await getCcmQueue(ccmUser)).items.find((item) => item.trackingId === notSureCase.trackingId)!;
    assert.equal(ccmCustomRead.customDueDays, 41);
    assert.equal(ccmCustomRead.customDueHours, 3);
    await setCcmPriority(ccmUser, notSureCase.trackingId, { priority: "High" });
    const presetCcm = await prisma.complaint.findUniqueOrThrow({ where: { id: notSureCase.id } });
    assert.equal(presetCcm.customDueDays, null);
    assert.equal(presetCcm.customDueHours, null);
    await assert.rejects(setIdentityGrant(student, notSureCase.trackingId, { resolverUserId: actors.resolver!.id }),
      (error: unknown) => error instanceof Error && "code" in error && error.code === "COMPONENT_NOT_READY");
    await forwardComplaint(ccmUser, notSureCase.trackingId, { componentId: administration.id });
    const routedNotSureCase = await prisma.complaint.findUniqueOrThrow({ where: { id: notSureCase.id }, select: { originalComponentId: true, componentId: true, ownedByCcm: true } });
    assert.equal(routedNotSureCase.originalComponentId, administration.id);
    assert.equal(routedNotSureCase.componentId, administration.id);
    assert.equal(routedNotSureCase.ownedByCcm, false);
    assert.equal(await prisma.complaintViewer.count({ where: { complaintId: notSureCase.id, userId: actors.ccm!.id, reason: "ccm_routing_metadata" } }), 1);
    await assert.rejects(resolveComplaintAccess(ccmUser, notSureCase.id), (error: unknown) => error instanceof Error && "status" in error && error.status === 404);
    await assert.rejects(getComplaintDetail(ccmUser, notSureCase.trackingId), (error: unknown) => error instanceof Error && "status" in error && error.status === 404);
    await assert.rejects(getComplaintIdentity(ccmUser, notSureCase.trackingId), (error: unknown) => error instanceof Error && "status" in error && error.status === 404);
    const routedMetadata = await getCcmRoutedMetadata(ccmUser);
    const routedRecord = routedMetadata.items.find((item) => item.trackingId === notSureCase.trackingId);
    assert.deepEqual(Object.keys(routedRecord ?? {}).sort(), ["createdAt", "destination", "dueDate", "priority", "status", "trackingId", "updatedAt"]);
    assert.equal(routedRecord?.destination, `Administration ${nonce}`);
    assert.equal((await prisma.identityRevealGrant.findFirstOrThrow({ where: { participantId: notSureParticipant.id }, select: { status: true, resolverUserId: true } })).status, "pending");
    await assert.rejects(delegateComplaint(session(actors["other-owner"]!, [`Administration ${nonce}`], ["senior_resolver"]), notSureCase.trackingId, { resolverId: actors["other-owner"]!.id }),
      (error: unknown) => error instanceof Error && "code" in error && error.code === "IDENTITY_SELECTION_REQUIRED");
    await setIdentityGrant(student, notSureCase.trackingId, { resolverUserId: actors["other-owner"]!.id });
    assert.equal((await prisma.identityRevealGrant.findFirstOrThrow({ where: { participantId: notSureParticipant.id, status: "granted" }, select: { resolverUserId: true } })).resolverUserId, actors["other-owner"]!.id);
    await forwardComplaint(session(actors["other-owner"]!, [`Administration ${nonce}`], ["senior_resolver"]), notSureCase.trackingId, { componentId: other.id });
    const reroutedNotSureCase = await prisma.complaint.findUniqueOrThrow({ where: { id: notSureCase.id }, select: { originalComponentId: true, componentId: true } });
    assert.equal(reroutedNotSureCase.originalComponentId, administration.id);
    assert.equal(reroutedNotSureCase.componentId, other.id);
    assert.equal((await prisma.identityRevealGrant.findFirstOrThrow({ where: { participantId: notSureParticipant.id, status: "pending" }, select: { status: true } })).status, "pending");

    const needsInfoCase = await prisma.complaint.create({ data: {
      trackingId: `F10-${nonce}-CCM_INFO`, category: "NotSure", description: "Feature 12 CCM more-information integration fixture.",
      status: "Submitted", ownerUserId: actors.ccm!.id, ownedByCcm: true, isAnonymous: false,
    } });
    createdComplaintIds.push(needsInfoCase.id);
    await prisma.complaintParticipant.create({ data: { complaintId: needsInfoCase.id, userId: actors.student!.id, kind: "complainer", isAnonymous: false } });
    await applyComplaintTransition(ccmUser, needsInfoCase.trackingId, { to: "Needs info from student", payload: { message: "Please clarify which office you contacted." } });
    const afterInfoRequest = await prisma.complaint.findUniqueOrThrow({ where: { id: needsInfoCase.id }, select: { resumeStatus: true } });
    assert.equal(afterInfoRequest.resumeStatus, "Triaged");
    await applyComplaintTransition(student, needsInfoCase.trackingId, { to: "Triaged", payload: { message: "I contacted the Student Affairs office." } });
    assert.equal((await prisma.complaint.findUniqueOrThrow({ where: { id: needsInfoCase.id }, select: { status: true } })).status, "Triaged");

    const mergeSurvivor = await createComplaint("MERGE_SURVIVOR", false, actors["survivor-student"]!.id);
    const mergeDuplicate = await prisma.complaint.create({ data: {
      trackingId: `F10-${nonce}-MERGE_DUPLICATE`, category: "NotSure", description: "Feature 12 merge duplicate fixture.",
      status: "Triaged", dueDate: new Date(Date.now() - 86_400_000), ownerUserId: actors.ccm!.id, ownedByCcm: true,
      isAnonymous: true, flaggedAlreadyRaised: true,
    } });
    createdComplaintIds.push(mergeDuplicate.id);
    const duplicateParticipant = await prisma.complaintParticipant.create({ data: { complaintId: mergeDuplicate.id, userId: actors.student!.id, kind: "complainer", isAnonymous: true } });
    await prisma.identityRevealGrant.create({ data: { participantId: duplicateParticipant.id, status: "pending" } });
    await mergeComplaint(ccmUser, mergeDuplicate.trackingId, { survivorTrackingId: mergeSurvivor.trackingId });
    const merged = await prisma.complaint.findUniqueOrThrow({ where: { id: mergeDuplicate.id }, select: { status: true, mergedIntoId: true, participants: { select: { userId: true } }, timelineEvents: { where: { type: "merged" }, select: { id: true } } } });
    assert.equal(merged.status, "MergedDuplicate");
    assert.equal(merged.mergedIntoId, mergeSurvivor.id);
    assert.equal(merged.participants.some((participant) => participant.userId === actors.student!.id), true);
    assert.equal(merged.timelineEvents.length, 1);
    const survivorCosigner = await prisma.complaintParticipant.findUniqueOrThrow({ where: { complaintId_userId: { complaintId: mergeSurvivor.id, userId: actors.student!.id } }, select: { kind: true, isAnonymous: true, revealGrants: { select: { status: true, resolverUserId: true } } } });
    assert.equal(survivorCosigner.kind, "cosigner");
    assert.equal(survivorCosigner.isAnonymous, true);
    assert.deepEqual(survivorCosigner.revealGrants, [{ status: "pending", resolverUserId: null }]);
    await setIdentityGrant(student, mergeSurvivor.trackingId, { resolverUserId: actors.resolver!.id });
    assert.equal((await prisma.identityRevealGrant.findFirstOrThrow({ where: { participant: { complaintId: mergeSurvivor.id }, status: "granted" }, select: { status: true } })).status, "granted");
    await shareComplaint(owner, mergeSurvivor.trackingId, { componentIds: [faculty.id] });
    assert.equal((await prisma.identityRevealGrant.findFirstOrThrow({ where: { participant: { complaintId: mergeSurvivor.id, kind: "cosigner" }, status: "pending" }, select: { status: true } })).status, "pending");
    assert.equal(await prisma.notification.count({ where: { complaintId: mergeSurvivor.id, type: "identity_reselection_required", userId: actors.student!.id } }), 1);
    assert.equal(await prisma.notification.count({ where: { complaintId: mergeSurvivor.id, type: "complaint_duplicate_merged", userId: actors["survivor-student"]!.id } }), 1);
    const mergedList = await (await import("./complaintReads.js")).listComplaints(ccmUser, { search: mergeDuplicate.trackingId });
    assert.equal(mergedList.items[0]?.overdue, false);

    const ownerMergeDuplicate = await createComplaint("OWNER_MERGE_SOURCE");
    const ownerMergeSurvivor = await createComplaint("OWNER_MERGE_TARGET");
    const crossComponentCandidate = await prisma.complaint.create({ data: {
      trackingId: `F10-${nonce}-OWNER_CROSS_COMPONENT`, category: "Academic", componentId: other.id,
      originalComponentId: other.id, description: "A different component complaint.", status: "Triaged",
      ownerUserId: actors["other-owner"]!.id, ownerComponentId: other.id, isAnonymous: false,
    } });
    createdComplaintIds.push(crossComponentCandidate.id);
    const ownerCandidates = await getOwnerMergeCandidates(owner, ownerMergeDuplicate.trackingId, { search: ownerMergeSurvivor.trackingId });
    assert.deepEqual(ownerCandidates.items.map((candidate) => candidate.trackingId), [ownerMergeSurvivor.trackingId]);
    assert.equal(ownerCandidates.items[0]?.component, `Department ${nonce}`);
    assert.deepEqual((await getOwnerMergeCandidates(owner, ownerMergeDuplicate.trackingId, { search: crossComponentCandidate.trackingId })).items, []);
    await assert.rejects(getOwnerMergeCandidates(session(actors["other-owner"]!, [`Other ${nonce}`], ["senior_resolver"]), ownerMergeDuplicate.trackingId, {}), (error: unknown) => error instanceof Error && "status" in error && (error.status === 403 || error.status === 404));
    await assert.rejects(mergeComplaint(owner, ownerMergeDuplicate.trackingId, { survivorTrackingId: crossComponentCandidate.trackingId }), (error: unknown) => error instanceof Error && "code" in error && error.code === "CROSS_COMPONENT_MERGE_REQUIRES_CCM");
    await mergeComplaint(owner, ownerMergeDuplicate.trackingId, { survivorTrackingId: ownerMergeSurvivor.trackingId });
    assert.equal((await prisma.complaint.findUniqueOrThrow({ where: { id: ownerMergeDuplicate.id }, select: { mergedIntoId: true } })).mergedIntoId, ownerMergeSurvivor.id);

    const overdueCase = await prisma.complaint.create({ data: {
      trackingId: `F17-${nonce}-OVERDUE`, category: "Academic", componentId: department.id,
      description: "Feature 17 overdue notification integration fixture.", status: "Triaged",
      priority: "Custom", customDueDays: 0, customDueHours: 1,
      ownerUserId: actors.owner!.id, ownerComponentId: department.id, dueDate: new Date(Date.now() - 3_600_000), isAnonymous: false,
    } });
    createdComplaintIds.push(overdueCase.id);
    await notifyOverdueCases();
    await notifyOverdueCases();
    assert.equal(await prisma.overdueNotification.count({ where: { complaintId: overdueCase.id } }), 1);
    assert.equal(await prisma.notification.count({ where: { complaintId: overdueCase.id, type: "complaint_overdue", userId: actors.owner!.id } }), 1);
    await prisma.complaint.update({ where: { id: overdueCase.id }, data: { dueDate: new Date(Date.now() - 2 * 3_600_000) } });
    await notifyOverdueCases();
    assert.equal(await prisma.overdueNotification.count({ where: { complaintId: overdueCase.id } }), 2);
    assert.equal(await prisma.notification.count({ where: { complaintId: overdueCase.id, type: "complaint_overdue", userId: actors.owner!.id } }), 2);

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
    const pendingIdentityDetail = await getComplaintDetail(student, sharedCase.trackingId);
    assert.equal(pendingIdentityDetail.identitySelectionRequired, true);
    assert.equal(pendingIdentityDetail.identityReveal?.status, "pending");
    assert.deepEqual(new Set(pendingIdentityDetail.identityReveal?.resolvers.map((resolver) => resolver.component)), new Set([`Department ${nonce}`, `Faculty ${nonce}`, `Administration ${nonce}`]));
    await assert.rejects(applyComplaintTransition(priorResolver, sharedCase.trackingId, { to: "In progress", payload: { taskId: facultyTask.id } }),
      (error: unknown) => error instanceof Error && "code" in error && error.code === "IDENTITY_SELECTION_REQUIRED");
    await setIdentityGrant(student, sharedCase.trackingId, { resolverUserId: actors.resolver!.id });
    const identityRevealEvent = await prisma.analyticsEvent.findFirstOrThrow({
      where: { name: "complaint_identity_reveal" },
      orderBy: { createdAt: "desc" },
      select: { properties: true },
    });
    assert.deepEqual(identityRevealEvent.properties, {});
    const grantedIdentityDetail = await getComplaintDetail(student, sharedCase.trackingId);
    assert.equal(grantedIdentityDetail.identitySelectionRequired, false);
    assert.equal(grantedIdentityDetail.identityReveal?.resolverUserId, actors.resolver!.id);
    assert.equal((await getComplaintIdentity(priorResolver, sharedCase.trackingId)).participants[0]?.name, actors.student!.name);
    const resolverDetail = await getComplaintDetail(priorResolver, sharedCase.trackingId);
    assert.equal(resolverDetail.identityReveal, null);
    assert.equal(complaintDetailResponseSchema.safeParse(resolverDetail).success, true);
    const participantList = await listComplaints(student, { search: sharedCase.trackingId });
    assert.equal(complaintListResponseSchema.safeParse(participantList).success, true);
    assert.equal(JSON.stringify(participantList).includes(actors.student!.email), false);
    assert.equal(JSON.stringify(participantList).includes(actors.student!.name), false);
    const otherResolver = session(actors["other-resolver"]!, [`Department ${nonce}`], ["resolver"]);
    assert.equal((await resolveComplaintAccess(otherResolver, sharedCase.id)).canRead, true);
    await assert.rejects(getComplaintIdentity(otherResolver, sharedCase.trackingId), (error: unknown) => error instanceof Error && "status" in error && error.status === 403);
    const facultyOwner = session(actors["faculty-owner"]!, [`Faculty ${nonce}`], ["senior_resolver"]);
    await assert.rejects(getComplaintIdentity(facultyOwner, sharedCase.trackingId), (error: unknown) => error instanceof Error && "status" in error && error.status === 403);
    await assert.rejects(getComplaintIdentity(ccmUser, sharedCase.trackingId), (error: unknown) => error instanceof Error && "status" in error && error.status === 404);
    await assert.rejects(getComplaintIdentity(adminUser, sharedCase.trackingId), (error: unknown) => error instanceof Error && "status" in error && error.status === 403);
    await assert.rejects(prisma.identityRevealGrant.create({ data: { participantId: grant.participantId, resolverUserId: actors["other-resolver"]!.id, status: "granted" } }));
    await applyComplaintTransition(priorResolver, sharedCase.trackingId, { to: "In progress", payload: { taskId: facultyTask.id } });
    await setIdentityGrant(student, sharedCase.trackingId, { resolverUserId: actors["faculty-owner"]!.id });
    assert.equal((await getComplaintIdentity(facultyOwner, sharedCase.trackingId)).participants[0]?.name, actors.student!.name);
    assert.equal((await getComplaintDetail(facultyOwner, sharedCase.trackingId)).identityReveal, null);
    await assert.rejects(getComplaintIdentity(priorResolver, sharedCase.trackingId), (error: unknown) => error instanceof Error && "status" in error && error.status === 403);
    assert.equal((await prisma.identityRevealGrant.findMany({ where: { participant: { complaintId: sharedCase.id }, status: { in: ["pending", "granted"] } } })).length, 1);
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
    // Timeline and identity audit rows are append-only. Keep integration fixtures
    // in the isolated test database and discard that database after the suite.
    await prisma.$disconnect();
  }
});
