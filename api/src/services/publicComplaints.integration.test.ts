import assert from "node:assert/strict";
import test from "node:test";
import { publicComplaintsResponseSchema, publicDescriptionExcerpt } from "@cmp3/shared";
import { prisma } from "../db/client.js";
import type { SessionUser } from "../types/auth.js";
import { listPublicComplaints, removeComplaintFromPublicView } from "./publicComplaints.js";

const databaseAvailable = await prisma.$connect().then(() => true).catch(() => false);
await prisma.$disconnect();
const nonce = `${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;

function session(user: { id: string; email: string; name: string }, systemRole: SessionUser["systemRole"] = "user"): SessionUser {
  return {
    ...user,
    systemRole,
    viewRole: systemRole === "admin" ? "Admin" : systemRole === "ccm" ? "CCM" : "Owner",
    componentNames: [], department: null, faculty: null, isActive: true, memberRoles: [],
  };
}

test("public complaints exclude identity fields, respect filters, and can only be removed permanently by their Owner", { skip: databaseAvailable ? false : "test database is unavailable" }, async () => {
  let layerId: string | undefined;
  try {
    await prisma.$connect();
    const layer = await prisma.layer.create({ data: { name: `Public test ${nonce}` } });
    layerId = layer.id;
    const component = await prisma.component.create({ data: { layerId, name: `Public test ${nonce}`, rankLevel: 1 } });
    const actors = Object.fromEntries(await Promise.all(["owner", "student", "cosigner", "admin"].map(async (key) => {
      const user = await prisma.user.create({ data: {
        name: `Public test ${key}`,
        email: `public-test-${key}-${nonce}@example.test`,
        passwordHash: "fixture",
        systemRole: key === "admin" ? "admin" : "user",
      } });
      return [key, user] as const;
    }))) as Record<string, { id: string; email: string; name: string }>;
    await prisma.componentMember.create({ data: { componentId: component.id, userId: actors.owner!.id, memberRole: "senior_resolver", title: "Chair" } });

    const submittedAt = new Date(Date.now() - 2_000);
    const overdueAt = new Date(Date.now() - 86_400_000);
    const publicComplaint = await prisma.complaint.create({ data: {
      trackingId: `PUB-${nonce}-1`, category: "Academic", componentId: component.id, originalComponentId: component.id,
      description: `${"😀".repeat(30)} then private details`, priority: "High", status: "InProgress",
      createdAt: submittedAt, updatedAt: submittedAt, dueDate: overdueAt, ownerUserId: actors.owner!.id, ownerComponentId: component.id,
      isAnonymous: true, publicOptIn: true, resolutionText: "Private resolution text", resolutionReason: "Private reason",
    } });
    const namedComplaint = await prisma.complaint.create({ data: {
      trackingId: `PUB-${nonce}-2`, category: "Academic", componentId: component.id, originalComponentId: component.id,
      description: `${"😀".repeat(30)} then private details`, priority: "High", status: "InProgress",
      createdAt: submittedAt, updatedAt: submittedAt, dueDate: overdueAt, ownerUserId: actors.owner!.id, ownerComponentId: component.id,
      isAnonymous: false, publicOptIn: true,
    } });
    const unassignedComplaint = await prisma.complaint.create({ data: {
      trackingId: `PUB-${nonce}-3`, category: "NotSure", description: "A second public complaint description for filters.",
      status: "Closed", priority: "Medium", outcome: "Resolved", dueDate: new Date(Date.now() - 86_400_000),
      isAnonymous: false, publicOptIn: true,
    } });
    const privateComplaint = await prisma.complaint.create({ data: {
      trackingId: `PUB-${nonce}-4`, category: "Academic", componentId: component.id, description: "A private complaint that must never appear in the public list.",
      status: "Triaged", priority: "Low", isAnonymous: false, publicOptIn: false,
    } });
    await prisma.complaintParticipant.createMany({ data: [
      { complaintId: publicComplaint.id, userId: actors.student!.id, kind: "complainer", isAnonymous: true },
      { complaintId: publicComplaint.id, userId: actors.cosigner!.id, kind: "cosigner", isAnonymous: true },
      { complaintId: namedComplaint.id, userId: actors.student!.id, kind: "complainer", isAnonymous: false },
      { complaintId: namedComplaint.id, userId: actors.cosigner!.id, kind: "cosigner", isAnonymous: false },
    ] });

    const reader = session(actors.student!);
    const all = publicComplaintsResponseSchema.parse(await listPublicComplaints(reader, {}));
    const item = all.items.find(({ id }) => id === publicComplaint.id);
    const namedItem = all.items.find(({ id }) => id === namedComplaint.id);
    assert.ok(item);
    assert.ok(namedItem);
    assert.equal(item.descriptionPreview, publicDescriptionExcerpt(`${"😀".repeat(30)} then private details`, all.percentage));
    assert.equal(item.coSignerCount, 1);
    assert.equal(item.overdue, true);
    assert.equal(item.canRemovePublic, false);
    assert.equal(all.items.some(({ id }) => id === privateComplaint.id), false);
    assert.deepEqual({ ...item, id: "" }, { ...namedItem, id: "" }, "anonymous and named complaints with the same public facts have the same public representation");
    assert.deepEqual(Object.keys(all).sort(), ["components", "items", "percentage"]);
    assert.deepEqual(Object.keys(all.items.find(({ id }) => id === unassignedComplaint.id) ?? {}).sort(), Object.keys(item).sort());
    assert.deepEqual(Object.keys(item).sort(), ["canRemovePublic", "category", "coSignerCount", "component", "descriptionPreview", "dueAt", "id", "outcome", "overdue", "priority", "rating", "status", "submittedAt", "updatedAt"].sort());
    const serializedResponse = JSON.stringify(all);
    assert.equal(serializedResponse.includes("Private resolution"), false);
    for (const actor of Object.values(actors)) {
      assert.equal(serializedResponse.includes(actor.id), false, "public response must not include participant or owner user IDs");
      assert.equal(serializedResponse.includes(actor.name), false, "public response must not include participant or owner names");
      assert.equal(serializedResponse.includes(actor.email), false, "public response must not include participant or owner emails");
    }

    const ownerView = await listPublicComplaints(session(actors.owner!), {});
    assert.equal(ownerView.items.find(({ id }) => id === publicComplaint.id)?.canRemovePublic, true);
    assert.equal((await listPublicComplaints(reader, { category: "Not sure", status: "Closed", component: "Not assigned yet" })).items.some(({ id }) => id === unassignedComplaint.id), true);
    assert.equal((await listPublicComplaints(reader, { component: component.name })).items.some(({ id }) => id === publicComplaint.id), true);

    await assert.rejects(removeComplaintFromPublicView(reader, publicComplaint.id), { status: 403 });
    await assert.rejects(removeComplaintFromPublicView(session(actors.admin!, "admin"), publicComplaint.id), { status: 403 });
    await removeComplaintFromPublicView(session(actors.owner!), publicComplaint.id);
    await removeComplaintFromPublicView(session(actors.owner!), publicComplaint.id);
    assert.equal(await prisma.complaintTimelineEvent.count({ where: { complaintId: publicComplaint.id, type: "public_visibility_removed" } }), 1);
    assert.equal((await listPublicComplaints(reader, {})).items.some(({ id }) => id === publicComplaint.id), false);
    await assert.rejects(prisma.complaint.update({ where: { id: publicComplaint.id }, data: { publicOptIn: true } }));

    const adminView = await listPublicComplaints(session(actors.admin!, "admin"), {});
    assert.equal(adminView.items.some(({ id }) => id === unassignedComplaint.id), true);
    assert.equal(adminView.items.find(({ id }) => id === unassignedComplaint.id)?.canRemovePublic, false);
  } finally {
    // Visibility removal appends immutable timeline rows. Discard these fixtures
    // with the disposable integration database instead of deleting audit history.
    await prisma.$disconnect();
  }
});
