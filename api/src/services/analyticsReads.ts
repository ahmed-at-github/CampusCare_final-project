import { Prisma } from "@prisma/client";
import { ANALYTICS_TIME_ZONE, ANALYTICS_UNROUTED_KEY, ANALYTICS_UNROUTED_NAME, SYSTEM_ROLE, analyticsQuerySchema, analyticsResponseSchema, type AnalyticsComponent, type AnalyticsSummary, type AnalyticsView } from "@cmp3/shared";
import { prisma } from "../db/client.js";
import { aggregateAnalytics, aggregateMonthlyTurnaround, aggregateRecurringIndicators } from "../db/analytics.js";
import { AppError } from "../middleware/errors.js";

const EMPTY_SUMMARY: AnalyticsSummary = { openCount: 0, overdueCount: 0, averageOpenAgeHours: null, medianTurnaroundHours: null, closedCount: 0 };
const MONTH_LABEL = new Intl.DateTimeFormat("en", { month: "short", timeZone: ANALYTICS_TIME_ZONE });
const MONTH_FULL_LABEL = new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: ANALYTICS_TIME_ZONE });

export async function getAnalytics(userId: string, input: unknown, now = new Date()): Promise<AnalyticsView> {
  const parsed = analyticsQuerySchema.safeParse(input);
  if (!parsed.success) throw new AppError(400, "INVALID_ANALYTICS_FILTER", "Choose a valid analytics component filter.");
  try {
    return await prisma.$transaction(async (tx) => {
      const account = await tx.user.findUnique({ where: { id: userId }, select: {
        isActive: true, systemRole: true, componentMemberships: { select: { componentId: true } },
      } });
      if (!account?.isActive) throw new AppError(401, "UNAUTHENTICATED", "Please sign in again to view analytics.");
      const globalScope = account.systemRole === SYSTEM_ROLE.ADMIN || account.systemRole === SYSTEM_ROLE.CCM;
      const membershipIds = account.componentMemberships.map((membership) => membership.componentId);
      if (!globalScope && !membershipIds.length) throw new AppError(403, "ANALYTICS_FORBIDDEN", "Analytics is available to staff within their current membership components.");
      const directory = await tx.component.findMany({
        where: globalScope ? {} : { id: { in: membershipIds } }, select: { id: true, name: true }, orderBy: [{ name: "asc" }, { id: "asc" }],
      });
      const components: AnalyticsComponent[] = directory.map((row) => ({ key: row.id, name: row.name }));
      if (globalScope) components.push({ key: ANALYTICS_UNROUTED_KEY, name: ANALYTICS_UNROUTED_NAME });
      const { component } = parsed.data;
      if (component && !components.some((row) => row.key === component)) {
        // The same response for missing and out-of-scope components avoids directory probing.
        throw new AppError(403, "ANALYTICS_COMPONENT_FORBIDDEN", "This component is unavailable in your analytics scope.");
      }
      const scope = component === ANALYTICS_UNROUTED_KEY ? Prisma.sql`c.component_id IS NULL`
        : component ? Prisma.sql`c.component_id = ${component}::uuid`
          : globalScope ? Prisma.sql`TRUE` : Prisma.sql`c.component_id IN (${Prisma.join(membershipIds.map((id) => Prisma.sql`${id}::uuid`))})`;

      const aggregates = await aggregateAnalytics(tx, scope, now);
      const months = await aggregateMonthlyTurnaround(tx, scope, now);
      const recurring = await aggregateRecurringIndicators(tx, scope);
      const total = aggregates.find((row) => row.isTotal);
      const summarize = (row: typeof total): AnalyticsSummary => row ? {
        openCount: row.openCount, overdueCount: row.overdueCount, averageOpenAgeHours: row.averageOpenAgeHours,
        medianTurnaroundHours: row.medianTurnaroundHours, closedCount: row.closedCount,
      } : { ...EMPTY_SUMMARY };
      const componentKey = (id: string | null): string => id ?? ANALYTICS_UNROUTED_KEY;
      return analyticsResponseSchema.parse({
        components,
        componentRows: components.filter((row) => !component || row.key === component).map((row) => ({ ...row, ...summarize(aggregates.find((aggregate) => !aggregate.isTotal && componentKey(aggregate.componentId) === row.key)) })),
        summary: summarize(total),
        monthlyTrend: months.map((row) => {
          const timestamp = new Date(`${row.month}-15T06:00:00.000Z`);
          return { ...row, label: MONTH_LABEL.format(timestamp), fullLabel: MONTH_FULL_LABEL.format(timestamp) };
        }),
        recurring: recurring.map((row) => {
          const key = componentKey(row.componentId);
          const name = components.find((item) => item.key === key)?.name;
          if (!name) throw new AppError(503, "ANALYTICS_UNAVAILABLE", "Analytics could not be loaded. Please try again.");
          return { componentKey: key, componentName: name, category: row.category, mergedCount: row.mergedCount, cosignerCount: row.cosignerCount };
        }),
        scopeLabel: globalScope ? "All components" : "Your membership components",
        snapshotAt: now.toISOString(), hasComplaints: (total?.caseCount ?? 0) > 0,
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead, timeout: 10_000, maxWait: 5_000 });
  } catch (error) {
    if (error instanceof AppError) throw error;
    // Never pass raw driver messages, SQL or account data into HTTP logs or responses.
    throw new AppError(503, "ANALYTICS_UNAVAILABLE", "Analytics could not be loaded. Please try again.");
  }
}
