import assert from "node:assert/strict";
import test from "node:test";
import argon2 from "argon2";
import { adminSnapshotResponseSchema } from "@cmp3/shared";
import { prisma } from "../db/client.js";
import type { SessionUser } from "../types/auth.js";
import { adminSnapshot, handoverSeniorResolver, reassignVacantOwner, saveMember, saveUser } from "./admin.js";
import { getComplaintDetail, getComplaintIdentity } from "./complaintReads.js";
import { applyComplaintTransition } from "./transitions.js";
import { resolveComplaintAccess } from "./access.js";

const databaseAvailable = await prisma.$connect().then(() => true).catch(() => false);
await prisma.$disconnect();
const nonce = `${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;

function session(user: { id: string; email: string; name: string }, systemRole: "admin" | "user", viewRole: "Admin" | "Owner"): SessionUser {
  return { ...user, systemRole, viewRole, isActive: true, memberRoles: [], componentNames: [], department: null, faculty: null };
}

test("Admin directory protects case content and hands over open cases without losing history", { skip: databaseAvailable ? false : "test database is unavailable" }, async () => {
  const createdUserIds: string[] = [];
  let componentId = "";
  let complaintId = "";
  let layerId = "";
  try {
    await prisma.$connect();
    const layer = await prisma.layer.create({ data: { name: `Test layer ${nonce}` } });
    layerId = layer.id;
    const component = await prisma.component.create({ data: { layerId, name: `Test component ${nonce}`, rankLevel: 10 } });
    componentId = component.id;
    const actors = Object.fromEntries(await Promise.all(["admin", "owner", "replacement", "student"].map(async (key) => {
      const user = await prisma.user.create({ data: { name: `Feature 16 ${key}`, email: `feature16-${key}-${nonce}@ugrad.iiuc.ac.bd`, passwordHash: "fixture", systemRole: key === "admin" ? "admin" : "user" } });
      createdUserIds.push(user.id);
      return [key, user] as const;
    }))) as Record<string, { id: string; email: string; name: string }>;
    const admin = actors.admin!;
    const owner = actors.owner!;
    const replacement = actors.replacement!;
    const student = actors.student!;
    const oldMember = await prisma.componentMember.create({ data: { componentId, userId: owner.id, memberRole: "senior_resolver", title: "Chair" } });
    const newMember = await prisma.componentMember.create({ data: { componentId, userId: replacement.id, memberRole: "resolver", title: "Teacher" } });
    const complaint = await prisma.complaint.create({ data: { trackingId: `F16-${nonce}`, category: "Academic", componentId, ownerComponentId: componentId, originalComponentId: componentId, description: "A private case that Admin must never receive.", isAnonymous: true, ownerUserId: owner.id, status: "Assigned", priority: "Medium", dueDate: new Date(Date.now() + 86_400_000) } });
    complaintId = complaint.id;
    const participant = await prisma.complaintParticipant.create({ data: { complaintId, userId: student.id, kind: "complainer", isAnonymous: true } });
    await prisma.identityRevealGrant.create({ data: { participantId: participant.id, resolverUserId: owner.id, status: "granted" } });
    await prisma.complaintTask.create({ data: { complaintId, componentId, assignedResolverId: owner.id, status: "Assigned" } });
    await prisma.complaintTask.create({ data: { complaintId, componentId, assignedResolverId: replacement.id, status: "Assigned" } });
    await prisma.complaintRemark.create({ data: { complaintId, authorId: owner.id, body: "Historic case remark" } });
    await prisma.complaintTimelineEvent.create({ data: { complaintId, actorId: owner.id, actorRole: "Owner", type: "status_changed", toValue: "Assigned" } });

    await assert.rejects(adminSnapshot(owner.id), { code: "FORBIDDEN" });
    await assert.rejects(saveMember(admin.id, null, { userId: admin.id, componentId, role: "resolver", title: "Invalid" }), { code: "ADMIN_CONFLICT" });
    await assert.rejects(prisma.componentMember.create({ data: { userId: admin.id, componentId, memberRole: "resolver", title: "Invalid" } }));
    await assert.rejects(saveUser(admin.id, owner.id, { name: owner.name, email: owner.email, role: "admin", departmentId: null, facultyId: null, active: true }), { code: "ADMIN_CONFLICT" });
    await assert.rejects(prisma.user.update({ where: { id: owner.id }, data: { systemRole: "admin" } }));
    await assert.rejects(saveUser(admin.id, replacement.id, { name: replacement.name, email: replacement.email, role: "user", departmentId: null, facultyId: null, active: false }), { code: "ADMIN_CONFLICT" });
    await assert.rejects(getComplaintDetail(session(admin, "admin", "Admin"), complaint.trackingId), { status: 403 });
    await assert.rejects(getComplaintIdentity(session(admin, "admin", "Admin"), complaint.trackingId), { status: 403 });
    await assert.rejects(applyComplaintTransition(session(admin, "admin", "Admin"), complaint.trackingId, { to: "In progress", payload: {} }), { status: 403 });

    const result = await handoverSeniorResolver(admin.id, oldMember.id, newMember.id);
    assert.equal(result.count, 1);
    const handedOver = await prisma.complaint.findUniqueOrThrow({ where: { id: complaintId } });
    assert.equal(handedOver.ownerUserId, replacement.id);
    assert.equal(handedOver.status, "Triaged");
    assert.equal(handedOver.dueDate?.getTime(), complaint.dueDate?.getTime());
    assert.equal(await prisma.complaintTask.count({ where: { complaintId } }), 0);
    assert.equal(await prisma.complaintRemark.count({ where: { complaintId, body: "Historic case remark" } }), 1);
    assert.equal(await prisma.complaintTimelineEvent.count({ where: { complaintId } }), 2);
    assert.equal((await prisma.identityRevealGrant.findFirstOrThrow({ where: { participantId: participant.id } })).status, "pending");
    assert.equal(await prisma.notification.count({ where: { complaintId, type: "identity_reselection_required", userId: student.id } }), 1);
    assert.equal((await resolveComplaintAccess(session(replacement, "user", "Owner"), complaintId)).canOwnerAct, true);
    const newOwnerDetail = await getComplaintDetail(session(replacement, "user", "Owner"), complaint.trackingId);
    assert.equal(JSON.stringify(newOwnerDetail).includes("Historic case remark"), true);
    await assert.rejects(resolveComplaintAccess(session(owner, "user", "Owner"), complaintId), { status: 404 });

    await prisma.complaint.update({ where: { id: complaintId }, data: { ownerUserId: null } });
    const snapshot = await adminSnapshot(admin.id);
    assert.equal(adminSnapshotResponseSchema.safeParse(snapshot).success, true);
    const vacant = snapshot.vacantCases.find((item) => item.trackingId === complaint.trackingId);
    assert.deepEqual(Object.keys(vacant ?? {}).sort(), ["componentId", "dueDate", "id", "status", "trackingId"]);
    assert.equal(JSON.stringify(vacant).includes("private case"), false);
    await reassignVacantOwner(admin.id, complaint.trackingId, replacement.id);
    assert.equal((await prisma.complaint.findUniqueOrThrow({ where: { id: complaintId } })).ownerUserId, replacement.id);

    const created = await saveUser(admin.id, null, { name: "New user", email: `feature16-new-${nonce}@ugrad.iiuc.ac.bd`, role: "user", departmentId: null, facultyId: null, active: true, generatePassword: true });
    createdUserIds.push(created.id);
    assert.equal(typeof created.generatedPassword, "string");
    assert.equal(await argon2.verify((await prisma.user.findUniqueOrThrow({ where: { id: created.id } })).passwordHash, created.generatedPassword!), true);
  } finally {
    // The timeline is append-only, so fixtures are retained in the isolated test database.
    // Dropping that database/container after the suite cleans them without bypassing the guard.
    await prisma.$disconnect();
  }
});
