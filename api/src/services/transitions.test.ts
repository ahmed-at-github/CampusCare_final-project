import assert from "node:assert/strict";
import test from "node:test";
import { ALLOWED_TRANSITIONS, COMPLAINT_STATUS, type ComplaintStatus } from "@cmp3/shared";
import { authorizeComplaintTransition, deriveComplaintStatus, validateTransitionPayload } from "./transitions.js";

const deferredToLaterFeatures: ComplaintStatus[] = [COMPLAINT_STATUS.MERGED, COMPLAINT_STATUS.REOPENED, COMPLAINT_STATUS.APPEALED];
const feature08Rows = ALLOWED_TRANSITIONS.flatMap((rule) => rule.from
  .flatMap((from) => rule.roles.map((role) => ({ from, to: rule.to, role, action: rule.action })))
  .filter((row) => !row.action && row.to !== COMPLAINT_STATUS.ASSIGNED && !deferredToLaterFeatures.includes(row.to)));

test("every Feature 08 transition row authorizes its shared role", () => {
  for (const row of feature08Rows) {
    assert.equal(authorizeComplaintTransition(row.from, row.to, [row.role]), row.role);
  }
});

test("wrong roles receive 403 and invalid transitions receive 409", () => {
  assert.throws(
    () => authorizeComplaintTransition(COMPLAINT_STATUS.SUBMITTED, COMPLAINT_STATUS.TRIAGED, ["Viewer"]),
    (error: unknown) => error instanceof Error && "status" in error && error.status === 403,
  );
  assert.throws(
    () => authorizeComplaintTransition(COMPLAINT_STATUS.SUBMITTED, COMPLAINT_STATUS.IN_PROGRESS, ["Owner"]),
    (error: unknown) => error instanceof Error && "status" in error && error.status === 409,
  );
  assert.throws(
    () => authorizeComplaintTransition(COMPLAINT_STATUS.SUBMITTED, COMPLAINT_STATUS.MERGED, ["Owner"]),
    (error: unknown) => error instanceof Error && "status" in error && error.status === 409,
  );
});

test("shared complaint status waits for all tasks to reach each workflow stage", () => {
  assert.equal(deriveComplaintStatus(["Assigned", "InProgress", "ResolutionProposed"]), "Assigned");
  assert.equal(deriveComplaintStatus(["InProgress", "ResolutionProposed"]), "InProgress");
  assert.equal(deriveComplaintStatus(["ResolutionProposed", "ResolutionProposed"]), "ResolutionProposed");
});

test("needs-info replies resume to the saved status and require a message", () => {
  assert.throws(
    () => validateTransitionPayload(COMPLAINT_STATUS.NEEDS_INFO, COMPLAINT_STATUS.TRIAGED, { message: "Reply" }, COMPLAINT_STATUS.IN_PROGRESS),
    (error: unknown) => error instanceof Error && "code" in error && error.code === "INVALID_RESUME_STATUS",
  );
  assert.throws(
    () => validateTransitionPayload(COMPLAINT_STATUS.NEEDS_INFO, COMPLAINT_STATUS.IN_PROGRESS, {}, COMPLAINT_STATUS.IN_PROGRESS),
    /Write a reply/,
  );
  assert.doesNotThrow(() => validateTransitionPayload(
    COMPLAINT_STATUS.NEEDS_INFO,
    COMPLAINT_STATUS.IN_PROGRESS,
    { message: "Here are the requested details." },
    COMPLAINT_STATUS.IN_PROGRESS,
  ));
});

test("reopened and appealed cases require priority before work resumes", () => {
  for (const from of [COMPLAINT_STATUS.REOPENED, COMPLAINT_STATUS.APPEALED]) {
    for (const to of [COMPLAINT_STATUS.ASSIGNED, COMPLAINT_STATUS.IN_PROGRESS]) {
      assert.throws(
        () => validateTransitionPayload(from, to, {}, null),
        /Choose a priority/,
      );
      assert.doesNotThrow(() => validateTransitionPayload(from, to, { priority: "High" }, null));
    }
  }
});
