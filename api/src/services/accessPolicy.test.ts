import assert from "node:assert/strict";
import test from "node:test";
import { buildComplaintAccess } from "./accessPolicy.js";

const facts = {
  ownerUserId: null,
  ownedByCcm: false,
  hasNamedParticipants: false,
  participantUserIds: [],
  assignedTaskIds: [],
  isViewer: false,
  hasIdentityGrant: false,
};

test("complainer can read their own case and identity", () => {
  const access = buildComplaintAccess({ id: "student", systemRole: "user" }, { ...facts, participantUserIds: ["student"] });
  assert.equal(access.canRead, true);
  assert.equal(access.canSeeIdentity, true);
  assert.deepEqual(access.roles, ["Complainer"]);
});

test("viewer can read shared case content but not identity", () => {
  const access = buildComplaintAccess({ id: "viewer", systemRole: "user" }, { ...facts, isViewer: true });
  assert.equal(access.canRead, true);
  assert.equal(access.canSeeIdentity, false);
  assert.equal(access.canOwnerAct, false);
});

test("assigned resolver can write only to their assigned task", () => {
  const access = buildComplaintAccess({ id: "resolver", systemRole: "user" }, { ...facts, assignedTaskIds: ["task-a"], hasNamedParticipants: true });
  assert.equal(access.canRead, true);
  assert.equal(access.canWriteTask("task-a"), true);
  assert.equal(access.canWriteTask("task-b"), false);
  assert.equal(access.canOwnerAct, false);
});

test("owner can act but does not see anonymous identity without a grant", () => {
  const access = buildComplaintAccess({ id: "owner", systemRole: "user" }, { ...facts, ownerUserId: "owner" });
  assert.equal(access.canRead, true);
  assert.equal(access.canOwnerAct, true);
  assert.equal(access.canSeeIdentity, false);
});

test("owner can see identity on a named complaint", () => {
  const access = buildComplaintAccess({ id: "owner", systemRole: "user" }, { ...facts, ownerUserId: "owner", hasNamedParticipants: true });
  assert.equal(access.canSeeIdentity, true);
});

test("CCM can read only while the case is owned by the CCM queue", () => {
  const active = buildComplaintAccess({ id: "ccm", systemRole: "ccm" }, { ...facts, ownedByCcm: true });
  const forwarded = buildComplaintAccess({ id: "ccm", systemRole: "ccm" }, facts);
  assert.equal(active.canRead, true);
  assert.deepEqual(active.roles, ["CCM member"]);
  assert.equal(forwarded.canRead, false);
});

test("chosen identity resolver receives read-only case access and identity", () => {
  const access = buildComplaintAccess({ id: "chosen-resolver", systemRole: "user" }, { ...facts, hasIdentityGrant: true });
  assert.equal(access.canRead, true);
  assert.equal(access.canSeeIdentity, true);
  assert.equal(access.canOwnerAct, false);
  assert.equal(access.canWriteTask("task-a"), false);
});

test("admin is denied before any content access", () => {
  assert.throws(
    () => buildComplaintAccess({ id: "admin", systemRole: "admin" }, facts),
    (error: unknown) => error instanceof Error && "status" in error && error.status === 403,
  );
});

test("unrelated user has no complaint access", () => {
  const access = buildComplaintAccess({ id: "stranger", systemRole: "user" }, facts);
  assert.equal(access.canRead, false);
  assert.deepEqual(access.roles, []);
});

test("forward removes prior Owner and resolver access when no relationship remains", () => {
  const formerOwner = buildComplaintAccess({ id: "former-owner", systemRole: "user" }, {
    ...facts,
    ownerUserId: "new-owner",
  });
  const formerResolver = buildComplaintAccess({ id: "former-resolver", systemRole: "user" }, facts);
  assert.equal(formerOwner.canRead, false);
  assert.equal(formerOwner.canOwnerAct, false);
  assert.equal(formerResolver.canRead, false);
});

test("escalation leaves the prior Owner read-only", () => {
  const priorOwner = buildComplaintAccess({ id: "prior-owner", systemRole: "user" }, { ...facts, isViewer: true });
  assert.equal(priorOwner.canRead, true);
  assert.equal(priorOwner.canOwnerAct, false);
  assert.equal(priorOwner.canWriteTask("old-task"), false);
});

test("shared resolver writes only to their assigned task while component viewers remain read-only", () => {
  const resolver = buildComplaintAccess({ id: "resolver", systemRole: "user" }, { ...facts, assignedTaskIds: ["task-a"], isViewer: true });
  const viewer = buildComplaintAccess({ id: "viewer", systemRole: "user" }, { ...facts, isViewer: true });
  assert.equal(resolver.canRead, true);
  assert.equal(resolver.canWriteTask("task-a"), true);
  assert.equal(resolver.canWriteTask("task-b"), false);
  assert.equal(viewer.canRead, true);
  assert.equal(viewer.canWriteTask("task-a"), false);
});
