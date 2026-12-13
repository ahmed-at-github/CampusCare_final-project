import { describe, expect, it } from "vitest";
import { priorityDeadlineSchema, complaintTransitionRequestSchema, delegateComplaintRequestSchema, complaintSubmissionSchema, complaintListQuerySchema } from "./schemas.js";

const resolverId = "123e4567-e89b-42d3-a456-426614174000";
describe("custom priority validation", () => {
  const valid = { priority: "Custom", customDueDays: 45, customDueHours: 6 };
  const wrap = [
    (value: object) => priorityDeadlineSchema.safeParse(value),
    (value: object) => complaintTransitionRequestSchema.safeParse({ to: "Triaged", payload: value }),
    (value: object) => delegateComplaintRequestSchema.safeParse({ resolverId, ...value }),
  ];
  it("accepts custom durations beyond 30 days through every staff request", () => {
    for (const parse of wrap) expect(parse(valid).success).toBe(true);
    expect(priorityDeadlineSchema.safeParse({ priority: "Custom", customDueDays: 0, customDueHours: 1 }).success).toBe(true);
  });
  it("rejects incomplete, zero, fractional, negative, oversized, and overflowing-hour durations", () => {
    for (const parse of wrap) {
      for (const value of [
        { priority: "Custom" }, { ...valid, customDueDays: undefined }, { ...valid, customDueHours: undefined },
        { ...valid, customDueDays: 0, customDueHours: 0 }, { ...valid, customDueDays: -1 },
        { ...valid, customDueDays: 1.5 }, { ...valid, customDueHours: -1 }, { ...valid, customDueHours: 24 },
        { ...valid, customDueHours: 0.5 }, { ...valid, customDueDays: Number.MAX_SAFE_INTEGER },
        { ...valid, customDueDays: 4_000_000 }, { ...valid, customDueDays: "2" },
      ]) expect(parse(value).success).toBe(false);
    }
  });
  it("rejects custom duration fields with presets or without priority", () => {
    for (const parse of wrap) {
      expect(parse({ ...valid, priority: "High" }).success).toBe(false);
      expect(parse({ ...valid, priority: undefined }).success).toBe(false);
      expect(parse({ priority: "High" }).success).toBe(true);
    }
    expect(complaintTransitionRequestSchema.safeParse({ to: "In progress", payload: {} }).success).toBe(true);
  });
  it("allows filtering by Custom while rejecting it as a student hint", () => {
    expect(complaintListQuerySchema.safeParse({ priority: "Custom" }).success).toBe(true);
    const request = { category: "Not sure", componentId: null, description: "A".repeat(150), priorityHint: "Custom", isAnonymous: false, identityResolverId: null, anonymityAcknowledged: false, publicOptIn: false, flaggedAlreadyRaised: false, attachmentIds: [] };
    expect(complaintSubmissionSchema.safeParse(request).success).toBe(false);
    expect(complaintSubmissionSchema.safeParse({ ...request, priorityHint: "High" }).success).toBe(true);
  });
});
