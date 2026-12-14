import { Prisma } from "@prisma/client";
import { ANALYTICS_MONTH_COUNT, ANALYTICS_TIME_ZONE, COMPLAINT_STATUS, type AnalyticsSummary } from "@cmp3/shared";

export type AnalyticsAggregateRow = AnalyticsSummary & {
  componentId: string | null;
  isTotal: boolean;
  caseCount: number;
};
export type AnalyticsMonthRow = { month: string; medianDays: number | null; closedCount: number };
export type AnalyticsRecurringRow = { componentId: string | null; category: string; mergedCount: number; cosignerCount: number };

// Scope is composed by the service from trusted directory reads, never from raw SQL strings.
function scopedCases(scope: Prisma.Sql, now: Date): Prisma.Sql {
  return Prisma.sql`SELECT c.id, c.component_id, c.category, c.status, c.created_at, c.closed_at, c.due_date,
    c.status NOT IN (${COMPLAINT_STATUS.CLOSED}::complaint_status, ${COMPLAINT_STATUS.MERGED}::complaint_status) AS is_open,
    CASE WHEN c.status = ${COMPLAINT_STATUS.CLOSED}::complaint_status
      AND c.closed_at >= c.created_at AND c.closed_at <= ${now}
      THEN EXTRACT(EPOCH FROM (c.closed_at - c.created_at))::double precision / 3600 END AS turnaround_hours
    FROM complaints c WHERE ${scope}`;
}

export async function aggregateAnalytics(tx: Prisma.TransactionClient, scope: Prisma.Sql, now: Date): Promise<AnalyticsAggregateRow[]> {
  return tx.$queryRaw<AnalyticsAggregateRow[]>(Prisma.sql`
    WITH scoped AS (${scopedCases(scope, now)})
    SELECT component_id::text AS "componentId", GROUPING(component_id) = 1 AS "isTotal",
      COUNT(*)::integer AS "caseCount",
      (COUNT(*) FILTER (WHERE is_open))::integer AS "openCount",
      (COUNT(*) FILTER (WHERE is_open AND due_date < ${now}))::integer AS "overdueCount",
      (AVG(EXTRACT(EPOCH FROM (${now}::timestamptz - created_at)) / 3600) FILTER (WHERE is_open))::double precision AS "averageOpenAgeHours",
      percentile_cont(0.5) WITHIN GROUP (ORDER BY turnaround_hours) AS "medianTurnaroundHours",
      COUNT(turnaround_hours)::integer AS "closedCount"
    FROM scoped GROUP BY GROUPING SETS ((component_id), ())`);
}

export async function aggregateMonthlyTurnaround(tx: Prisma.TransactionClient, scope: Prisma.Sql, now: Date): Promise<AnalyticsMonthRow[]> {
  return tx.$queryRaw<AnalyticsMonthRow[]>(Prisma.sql`
    WITH scoped AS (${scopedCases(scope, now)}), months AS (
      SELECT generate_series(
        date_trunc('month', ${now}::timestamptz AT TIME ZONE ${ANALYTICS_TIME_ZONE}) - (${ANALYTICS_MONTH_COUNT - 1} * interval '1 month'),
        date_trunc('month', ${now}::timestamptz AT TIME ZONE ${ANALYTICS_TIME_ZONE}), interval '1 month') AS month
    )
    SELECT to_char(months.month, 'YYYY-MM') AS month,
      percentile_cont(0.5) WITHIN GROUP (ORDER BY scoped.turnaround_hours / 24) AS "medianDays",
      COUNT(scoped.turnaround_hours)::integer AS "closedCount"
    FROM months LEFT JOIN scoped ON scoped.turnaround_hours IS NOT NULL
      AND date_trunc('month', scoped.closed_at AT TIME ZONE ${ANALYTICS_TIME_ZONE}) = months.month
    GROUP BY months.month ORDER BY months.month`);
}

export async function aggregateRecurringIndicators(tx: Prisma.TransactionClient, scope: Prisma.Sql): Promise<AnalyticsRecurringRow[]> {
  // Aggregate each child relation independently, so two merges and three co-signers stay 2 and 3.
  return tx.$queryRaw<AnalyticsRecurringRow[]>(Prisma.sql`
    WITH survivors AS (
      SELECT c.id, c.component_id, c.category FROM complaints c
      WHERE ${scope} AND c.status <> ${COMPLAINT_STATUS.MERGED}::complaint_status
    ), merged AS (
      SELECT d.merged_into_id AS complaint_id, COUNT(*)::integer AS count
      FROM complaints d JOIN survivors s ON s.id = d.merged_into_id
      WHERE d.status = ${COMPLAINT_STATUS.MERGED}::complaint_status GROUP BY d.merged_into_id
    ), cosigners AS (
      SELECT p.complaint_id, COUNT(*)::integer AS count FROM complaint_participants p
      JOIN survivors s ON s.id = p.complaint_id WHERE p.kind = 'cosigner'::participant_kind GROUP BY p.complaint_id
    )
    SELECT s.component_id::text AS "componentId", s.category::text AS category,
      SUM(COALESCE(m.count, 0))::integer AS "mergedCount",
      SUM(COALESCE(p.count, 0))::integer AS "cosignerCount"
    FROM survivors s LEFT JOIN merged m ON m.complaint_id = s.id LEFT JOIN cosigners p ON p.complaint_id = s.id
    GROUP BY s.component_id, s.category HAVING SUM(COALESCE(m.count, 0)) > 0 OR SUM(COALESCE(p.count, 0)) > 0
    ORDER BY s.component_id, s.category`);
}
