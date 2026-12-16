import type { AnalyticsView } from "@cmp3/shared";

type CsvCell = string | number | null;
const COLUMNS = ["section", "scope", "selected_component", "snapshot_at", "component", "category", "month", "metric", "value", "unit"] as const;

function safeCell(value: CsvCell): string {
  const raw = value === null ? "" : String(value);
  // Component names come from database configuration and must never become
  // spreadsheet formulas after someone opens the downloaded CSV.
  const protectedValue = /^[\u0000-\u0020\uFEFF]*[=+\-@]/u.test(raw) ? `'${raw}` : raw;
  return `"${protectedValue.replaceAll('"', '""')}"`;
}

export function selectedAnalyticsScope(view: AnalyticsView, component?: string): string {
  return component ? view.components.find((item) => item.key === component)?.name ?? "Selected component"
    : view.scopeLabel === "All components" ? "All components" : "All your components";
}

export function analyticsExportFilename(view: AnalyticsView, format: "csv" | "pdf"): string {
  return `analytics-${view.snapshotAt.replace(/[:.]/g, "-")}.${format}`;
}

export function renderAnalyticsCsv(view: AnalyticsView, component?: string): Buffer {
  const selected = selectedAnalyticsScope(view, component);
  const rows: CsvCell[][] = [Array.from(COLUMNS)];
  const add = (section: string, name: string, category: string, month: string, metric: string, value: number | null, unit: string): void => {
    rows.push([section, view.scopeLabel, selected, view.snapshotAt, name, category, month, metric, value, unit]);
  };

  add("summary", "", "", "", "open_count", view.summary.openCount, "cases");
  add("summary", "", "", "", "overdue_count", view.summary.overdueCount, "cases");
  add("summary", "", "", "", "average_open_age", view.summary.averageOpenAgeHours, "hours");
  add("summary", "", "", "", "median_turnaround", view.summary.medianTurnaroundHours, "hours");
  add("summary", "", "", "", "closed_count", view.summary.closedCount, "cases");
  for (const month of view.monthlyTrend) {
    add("monthly_turnaround", "", "", month.month, "median_turnaround", month.medianDays, "days");
    add("monthly_turnaround", "", "", month.month, "closed_count", month.closedCount, "cases");
  }
  for (const row of view.componentRows) {
    add("component", row.name, "", "", "open_count", row.openCount, "cases");
    add("component", row.name, "", "", "overdue_count", row.overdueCount, "cases");
    add("component", row.name, "", "", "average_open_age", row.averageOpenAgeHours, "hours");
    add("component", row.name, "", "", "median_turnaround", row.medianTurnaroundHours, "hours");
    add("component", row.name, "", "", "closed_count", row.closedCount, "cases");
  }
  for (const row of view.recurring) {
    add("recurring", row.componentName, row.category, "", "merged_duplicates", row.mergedCount, "reports");
    add("recurring", row.componentName, row.category, "", "co_signers", row.cosignerCount, "participants");
  }
  return Buffer.from(`\uFEFF${rows.map((row) => row.map(safeCell).join(",")).join("\r\n")}\r\n`, "utf8");
}
