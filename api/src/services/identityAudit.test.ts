import assert from "node:assert/strict";
import test from "node:test";
import { identityAuditEntries } from "./identityAudit.js";

test("one identity response for one participant creates exactly one audit entry", () => {
  const entries = identityAuditEntries("complaint-1", "resolver-1", [{ id: "participant-1" }]);
  assert.deepEqual(entries, [{ complaintId: "complaint-1", participantId: "participant-1", accessedBy: "resolver-1" }]);
  assert.equal(entries.length, 1);
});

test("an identity response with several participants audits each participant once", () => {
  const entries = identityAuditEntries("complaint-1", "resolver-1", [{ id: "participant-1" }, { id: "participant-2" }]);
  assert.equal(entries.length, 2);
  assert.deepEqual(entries.map((entry) => entry.participantId), ["participant-1", "participant-2"]);
});
