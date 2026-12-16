import assert from "node:assert/strict";
import test from "node:test";
import type { SessionUser } from "../types/auth.js";
import { getCcmSuggestionText } from "./routingSuggestions.js";

const ccm = { systemRole: "ccm" } as SessionUser;
const student = { systemRole: "user" } as SessionUser;

test("CCM suggestion text requires current queue ownership", async () => {
  let lookups = 0;
  const lookup = async () => { lookups += 1; return { description: "Private case text", ownedByCcm: true, status: "Submitted" }; };
  await assert.rejects(getCcmSuggestionText(student, "CMP-1", lookup), { status: 403 });
  assert.equal(lookups, 0);
  assert.equal(await getCcmSuggestionText(ccm, "CMP-1", lookup), "Private case text");
  await assert.rejects(getCcmSuggestionText(ccm, "CMP-1", async () => ({ description: "Former case", ownedByCcm: false, status: "Triaged" })), { status: 404 });
  await assert.rejects(getCcmSuggestionText(ccm, "CMP-1", async () => ({ description: "Closed case", ownedByCcm: true, status: "Closed" })), { status: 404 });
  await assert.rejects(getCcmSuggestionText(ccm, "CMP-1", async () => null), { status: 404 });
});
