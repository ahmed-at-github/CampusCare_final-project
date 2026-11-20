import assert from "node:assert/strict";
import test from "node:test";
import { assertDelegationRulePresent, escalationAtTop } from "./ownership.js";

test("delegation requires an explicit matching rule", () => {
  assert.doesNotThrow(() => assertDelegationRulePresent(true));
  assert.throws(() => assertDelegationRulePresent(false), (error: unknown) => error instanceof Error && "status" in error && error.status === 403);
});

test("escalating at the top of the hierarchy returns 409", () => {
  const error = escalationAtTop();
  assert.equal(error.status, 409);
  assert.equal(error.code, "ESCALATION_AT_TOP");
});
