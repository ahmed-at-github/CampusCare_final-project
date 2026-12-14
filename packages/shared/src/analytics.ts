import { z } from "zod";
import { COMPLAINT_CATEGORIES } from "./enums.js";

export const ANALYTICS_TIME_ZONE = "Asia/Dhaka";
export const ANALYTICS_MONTH_COUNT = 12;
export const ANALYTICS_UNROUTED_KEY = "ccm";
export const ANALYTICS_UNROUTED_NAME = "Awaiting component routing · CCM";
const MAX_COMPONENTS = 2_000;
const countSchema = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const durationSchema = z.number().finite().nonnegative().nullable();

export const analyticsComponentKeySchema = z.union([z.string().uuid(), z.literal(ANALYTICS_UNROUTED_KEY)]);
export const analyticsQuerySchema = z.object({ component: analyticsComponentKeySchema.optional() }).strict();
export const analyticsComponentSchema = z.object({
  key: analyticsComponentKeySchema,
  name: z.string().min(1).max(160),
}).strict();

const summaryShape = {
  openCount: countSchema,
  overdueCount: countSchema,
  averageOpenAgeHours: durationSchema,
  medianTurnaroundHours: durationSchema,
  closedCount: countSchema,
};
const summaryConsistency = (value: { openCount: number; overdueCount: number; averageOpenAgeHours: number | null; medianTurnaroundHours: number | null; closedCount: number }): boolean =>
  value.overdueCount <= value.openCount
  && (value.openCount === 0) === (value.averageOpenAgeHours === null)
  && (value.closedCount === 0) === (value.medianTurnaroundHours === null);

export const analyticsSummarySchema = z.object(summaryShape).strict().refine(summaryConsistency, "Analytics counts and durations are inconsistent.");
export const componentAnalyticsSchema = analyticsComponentSchema.extend(summaryShape).strict().refine(summaryConsistency, "Component counts and durations are inconsistent.");
export const monthlyTurnaroundSchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  label: z.string().min(1).max(12),
  fullLabel: z.string().min(1).max(40),
  medianDays: durationSchema,
  closedCount: countSchema,
}).strict().refine((value) => (value.closedCount === 0) === (value.medianDays === null), "Empty months must not have a median.");
export const recurringIndicatorSchema = z.object({
  componentKey: analyticsComponentKeySchema,
  componentName: z.string().min(1).max(160),
  category: z.enum(COMPLAINT_CATEGORIES),
  mergedCount: countSchema,
  cosignerCount: countSchema,
}).strict();
export const analyticsResponseSchema = z.object({
  components: z.array(analyticsComponentSchema).max(MAX_COMPONENTS),
  componentRows: z.array(componentAnalyticsSchema).max(MAX_COMPONENTS),
  summary: analyticsSummarySchema,
  monthlyTrend: z.array(monthlyTurnaroundSchema).length(ANALYTICS_MONTH_COUNT),
  recurring: z.array(recurringIndicatorSchema).max(MAX_COMPONENTS * COMPLAINT_CATEGORIES.length),
  scopeLabel: z.enum(["All components", "Your membership components"]),
  snapshotAt: z.string().datetime(),
  hasComplaints: z.boolean(),
}).strict();

export type AnalyticsQuery = z.infer<typeof analyticsQuerySchema>;
export type AnalyticsComponent = z.infer<typeof analyticsComponentSchema>;
export type AnalyticsSummary = z.infer<typeof analyticsSummarySchema>;
export type ComponentAnalytics = z.infer<typeof componentAnalyticsSchema>;
export type MonthlyTurnaround = z.infer<typeof monthlyTurnaroundSchema>;
export type RecurringIndicator = z.infer<typeof recurringIndicatorSchema>;
export type AnalyticsView = z.infer<typeof analyticsResponseSchema>;
