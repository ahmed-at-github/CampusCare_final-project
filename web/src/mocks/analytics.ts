import { COMPLAINT_CATEGORIES, COMPLAINT_STATUS, MOCK_USER_ROLE, type ComplaintCategory, type ComplaintStatus, type MockUserRole } from "@cmp3/shared";
import type { AnalyticsComponent, AnalyticsSummary, AnalyticsView, ComponentAnalytics, MonthlyTurnaround, RecurringIndicator } from "../components/analytics/analytics-types";

const HOUR_MS = 3_600_000;
const DAY_MS = HOUR_MS * 24;
export const ANALYTICS_PREVIEW_SNAPSHOT = "2026-12-14T06:00:00.000Z";
const SNAPSHOT_MS = Date.parse(ANALYTICS_PREVIEW_SNAPSHOT);
const MONTH_KEY_FORMATTER = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit" });
const [ACADEMIC, ADMINISTRATION, NOT_SURE] = COMPLAINT_CATEGORIES;
const COMPONENTS: AnalyticsComponent[] = [
  { key: "cse", name: "CSE Department" },
  { key: "engineering", name: "Faculty of Engineering" },
  { key: "registrar", name: "Registrar’s Office" },
  { key: "student-affairs", name: "Student Affairs" },
  { key: "library", name: "Library and Information" },
  { key: "transport", name: "Transport Management" },
  { key: "ccm", name: "Awaiting component routing · CCM" },
];
type SampleCase = {
  componentKey: string;
  category: ComplaintCategory;
  status: ComplaintStatus;
  createdAt: number;
  closedAt: number | null;
  dueAt: number | null;
  mergedCount: number;
  cosignerCount: number;
};

function createSampleCases(): SampleCase[] {
  const rows: SampleCase[] = [];
  for (const [componentIndex, component] of COMPONENTS.entries()) {
    if (component.key === "transport") continue; // A real empty component in the filter.
    const category = component.key === "ccm" ? NOT_SURE : componentIndex < 2 ? ACADEMIC : ADMINISTRATION;
    for (let month = 0; month < 12; month += 1) {
      // Leave March empty for CSE and February empty globally to demonstrate chart gaps.
      if (month === 1 || (month === 2 && component.key === "cse")) continue;
      if (component.key === "ccm" && month % 3 !== 0) continue;
      for (let sample = 0; sample < 3; sample += 1) {
        const closedAt = Date.UTC(2026, month, 5 + sample, 6);
        const durationDays = Math.max(0.5, 10 - month * 0.5 + componentIndex * 0.7 + sample - 1);
        rows.push({ componentKey: component.key, category, status: COMPLAINT_STATUS.CLOSED,
          createdAt: closedAt - durationDays * DAY_MS, closedAt, dueAt: closedAt - DAY_MS,
          mergedCount: sample === 0 && month % 3 === 0 ? componentIndex + 1 : 0,
          cosignerCount: sample === 0 && month % 3 === 0 ? componentIndex : 0 });
      }
    }
    const openStatuses = [COMPLAINT_STATUS.SUBMITTED, COMPLAINT_STATUS.TRIAGED, COMPLAINT_STATUS.ASSIGNED,
      COMPLAINT_STATUS.IN_PROGRESS, COMPLAINT_STATUS.NEEDS_INFO, COMPLAINT_STATUS.RESOLUTION_PROPOSED];
    const openCount = component.key === "library" ? 0 : 4 + componentIndex;
    for (let index = 0; index < openCount; index += 1) {
      const status = component.key === "ccm" ? COMPLAINT_STATUS.TRIAGED : openStatuses[index % openStatuses.length];
      rows.push({ componentKey: component.key, category, status,
        createdAt: SNAPSHOT_MS - (2 + index * 2 + componentIndex) * DAY_MS, closedAt: null,
        dueAt: index === 0 ? null : SNAPSHOT_MS + (index % 3 === 0 ? -2 : 3) * DAY_MS,
        mergedCount: index === 1 ? 2 : 0, cosignerCount: index === 1 ? 2 : 0 });
    }
    // Merged rows are terminal and do not inflate open counts or closure medians.
    rows.push({ componentKey: component.key, category, status: COMPLAINT_STATUS.MERGED,
      createdAt: SNAPSHOT_MS - 20 * DAY_MS, closedAt: null, dueAt: SNAPSHOT_MS - DAY_MS,
      mergedCount: 0, cosignerCount: 0 });
  }
  return rows;
}

const SAMPLE_CASES = createSampleCases();

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function summarize(rows: SampleCase[]): AnalyticsSummary {
  const open = rows.filter((row) => row.status !== COMPLAINT_STATUS.CLOSED && row.status !== COMPLAINT_STATUS.MERGED);
  const closed = rows.filter((row) => row.status === COMPLAINT_STATUS.CLOSED && row.closedAt !== null);
  return {
    openCount: open.length,
    overdueCount: open.filter((row) => row.dueAt !== null && row.dueAt < SNAPSHOT_MS).length,
    averageOpenAgeHours: open.length ? open.reduce((sum, row) => sum + (SNAPSHOT_MS - row.createdAt) / HOUR_MS, 0) / open.length : null,
    medianTurnaroundHours: median(closed.flatMap((row) => row.closedAt === null ? [] : [(row.closedAt - row.createdAt) / HOUR_MS])),
    closedCount: closed.length,
  };
}

function monthKey(timestamp: number): string {
  // en-CA supplies YYYY-MM; closure buckets always use the agreed university timezone.
  const parts = MONTH_KEY_FORMATTER.formatToParts(timestamp);
  return `${parts.find((part) => part.type === "year")?.value}-${parts.find((part) => part.type === "month")?.value}`;
}

export function getAnalyticsPreview(role: MockUserRole, selectedComponent: string, empty = false): AnalyticsView {
  // These are fictional memberships, not authorization. The live API will derive scope from the session.
  const globalScope = role === MOCK_USER_ROLE.CCM || role === MOCK_USER_ROLE.ADMIN;
  const membershipKeys = role === MOCK_USER_ROLE.OWNER ? ["cse", "engineering"] : ["cse"];
  const components = role === MOCK_USER_ROLE.STUDENT ? [] : COMPONENTS.filter((component) => globalScope || membershipKeys.includes(component.key));
  const selected = components.filter((component) => !selectedComponent || selectedComponent === component.key);
  const selectedKeys = new Set(selected.map((component) => component.key));
  const rows = empty ? [] : SAMPLE_CASES.filter((row) => selectedKeys.has(row.componentKey));
  const componentRows: ComponentAnalytics[] = selected.map((component) => ({ ...component, ...summarize(rows.filter((row) => row.componentKey === component.key)) }));
  const monthlyTrend: MonthlyTurnaround[] = Array.from({ length: 12 }, (_, month) => {
    const timestamp = Date.UTC(2026, month, 1, 6);
    const key = monthKey(timestamp);
    const closed = rows.filter((row) => row.status === COMPLAINT_STATUS.CLOSED && row.closedAt !== null && monthKey(row.closedAt) === key);
    const summary = summarize(closed);
    return { month: key,
      label: new Intl.DateTimeFormat("en", { month: "short", timeZone: "Asia/Dhaka" }).format(timestamp),
      fullLabel: new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "Asia/Dhaka" }).format(timestamp),
      medianDays: summary.medianTurnaroundHours === null ? null : summary.medianTurnaroundHours / 24,
      closedCount: summary.closedCount };
  });
  const recurring: RecurringIndicator[] = selected.flatMap((component) => COMPLAINT_CATEGORIES.flatMap((category) => {
    const matches = rows.filter((row) => row.componentKey === component.key && row.category === category && row.status !== COMPLAINT_STATUS.MERGED);
    const mergedCount = matches.reduce((sum, row) => sum + row.mergedCount, 0);
    const cosignerCount = matches.reduce((sum, row) => sum + row.cosignerCount, 0);
    return mergedCount || cosignerCount ? [{ componentKey: component.key, componentName: component.name, category, mergedCount, cosignerCount }] : [];
  }));
  return { components, componentRows, summary: summarize(rows), monthlyTrend, recurring,
    scopeLabel: globalScope ? "All components" : "Your membership components",
    snapshotAt: ANALYTICS_PREVIEW_SNAPSHOT, hasComplaints: rows.length > 0 };
}
