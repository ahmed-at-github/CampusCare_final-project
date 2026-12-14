import { describe, expect, it } from "vitest";
import { analyticsQuerySchema, analyticsResponseSchema, analyticsSummarySchema, monthlyTurnaroundSchema, recurringIndicatorSchema } from "./analytics.js";

const COMPONENT = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const emptySummary = { openCount: 0, overdueCount: 0, averageOpenAgeHours: null, medianTurnaroundHours: null, closedCount: 0 };
const emptyMonth = { month: "2026-01", label: "Jan", fullLabel: "January 2026", medianDays: null, closedCount: 0 };

describe("analytics boundary contracts", () => {
  it("allows only the component filter, with a UUID or the unrouted bucket", () => {
    for (const input of [{}, { component: COMPONENT }, { component: "ccm" }]) expect(analyticsQuerySchema.safeParse(input).success).toBe(true);
    for (const input of [{ component: "" }, { component: "arbitrary" }, { component: [COMPONENT] }, { component: "' OR 1=1 --" }, { userId: COMPONENT }, { scope: "all" }, { from: "2026-01-01" }]) expect(analyticsQuerySchema.safeParse(input).success).toBe(false);
  });
  it("requires counts and duration samples to agree, including true zero durations", () => {
    expect(analyticsSummarySchema.safeParse(emptySummary).success).toBe(true);
    expect(analyticsSummarySchema.safeParse({ openCount: 1, overdueCount: 1, averageOpenAgeHours: 0, medianTurnaroundHours: 0, closedCount: 1 }).success).toBe(true);
    for (const extra of [{ openCount: -1 }, { overdueCount: 1 }, { openCount: 0.5 }, { closedCount: 1 }, { medianTurnaroundHours: 0 }, { averageOpenAgeHours: Infinity }, { averageOpenAgeHours: -1 }]) expect(analyticsSummarySchema.safeParse({ ...emptySummary, ...extra }).success).toBe(false);
  });
  it("keeps missing monthly medians null and rejects invalid buckets", () => {
    expect(monthlyTurnaroundSchema.safeParse(emptyMonth).success).toBe(true);
    for (const extra of [{ medianDays: 0 }, { closedCount: 1 }, { month: "2026-13" }, { month: "2026-1" }, { medianDays: NaN }]) expect(monthlyTurnaroundSchema.safeParse({ ...emptyMonth, ...extra }).success).toBe(false);
  });
  it("strictly allowlists aggregate responses at every level", () => {
    const component = { key: COMPONENT, name: "Department" };
    const recurring = { componentKey: COMPONENT, componentName: "Department", category: "Academic", mergedCount: 2, cosignerCount: 3 };
    const response = { components: [component], componentRows: [{ ...component, ...emptySummary }], summary: emptySummary, recurring: [recurring], monthlyTrend: Array.from({ length: 12 }, (_, month) => ({ ...emptyMonth, month: `2026-${String(month + 1).padStart(2, "0")}` })), scopeLabel: "Your membership components", snapshotAt: "2026-12-14T06:00:00.000Z", hasComplaints: false };
    expect(analyticsResponseSchema.safeParse(response).success).toBe(true);
    for (const extra of [{ userId: COMPONENT }, { description: "Private" }, { actor_id: COMPONENT }, { feedback: "Private" }, { complaintIds: [COMPONENT] }]) {
      expect(analyticsResponseSchema.safeParse({ ...response, ...extra }).success).toBe(false);
      expect(analyticsResponseSchema.safeParse({ ...response, componentRows: [{ ...component, ...emptySummary, ...extra }] }).success).toBe(false);
      expect(recurringIndicatorSchema.safeParse({ ...recurring, ...extra }).success).toBe(false);
    }
    expect(analyticsResponseSchema.safeParse({ ...response, monthlyTrend: [emptyMonth] }).success).toBe(false);
  });
});
