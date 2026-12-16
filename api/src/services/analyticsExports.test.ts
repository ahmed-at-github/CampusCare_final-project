import assert from "node:assert/strict";
import test from "node:test";
import { analyticsResponseSchema } from "@cmp3/shared";
import { renderAnalyticsCsv } from "./analyticsExports.js";
import { renderAnalyticsPdf } from "./analyticsPdf.js";

const componentId = "11111111-1111-4111-8111-111111111111";
const name = "=SUM(1,2) CSE বিভাগ";
export const view = analyticsResponseSchema.parse({
  components: [{ key: componentId, name }],
  componentRows: [{ key: componentId, name, openCount: 2, overdueCount: 1, averageOpenAgeHours: 24, medianTurnaroundHours: 48, closedCount: 1 }],
  summary: { openCount: 2, overdueCount: 1, averageOpenAgeHours: 24, medianTurnaroundHours: 48, closedCount: 1 },
  monthlyTrend: Array.from({ length: 12 }, (_, index) => ({
    month: `2026-${String(index + 1).padStart(2, "0")}`, label: "Month", fullLabel: `Month ${index + 1} 2026`,
    medianDays: index === 0 ? 2 : null, closedCount: index === 0 ? 1 : 0,
  })),
  recurring: [{ componentKey: componentId, componentName: name, category: "Academic", mergedCount: 2, cosignerCount: 3 }],
  scopeLabel: "Your membership components", snapshotAt: "2026-12-16T06:00:00.000Z", hasComplaints: true,
});

test("CSV export includes every aggregate section and protects spreadsheet cells", () => {
  const csv = renderAnalyticsCsv(view, componentId).toString("utf8");
  assert.ok(csv.startsWith("\uFEFF\"section\",\"scope\""));
  assert.ok(csv.includes("\"'=SUM(1,2) CSE বিভাগ\""));
  for (const section of ["summary", "monthly_turnaround", "component", "recurring"]) assert.ok(csv.includes(`\"${section}\"`), section);
  for (const metric of ["open_count", "median_turnaround", "closed_count", "merged_duplicates", "co_signers"]) assert.ok(csv.includes(`\"${metric}\"`), metric);
  assert.ok(csv.includes("\"2026-12-16T06:00:00.000Z\""));
  assert.ok(csv.endsWith("\r\n"));
});

test("PDF export generates a complete binary report with mixed Latin and Bengali names", async () => {
  const pdf = await renderAnalyticsPdf(view, componentId);
  assert.equal(pdf.subarray(0, 5).toString("ascii"), "%PDF-");
  assert.ok(pdf.length > 5_000);
  assert.ok(pdf.includes(Buffer.from("%%EOF")));
});
