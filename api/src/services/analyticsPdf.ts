import PDFDocument from "pdfkit";
import { fileURLToPath } from "node:url";
import { ANALYTICS_TIME_ZONE, type AnalyticsView } from "@cmp3/shared";
import { selectedAnalyticsScope } from "./analyticsExports.js";

const MARGIN = 40;
const LINE_HEIGHT = 12;
const BENGALI = /[\u0980-\u09ff]/u;
const graphemes = new Intl.Segmenter("en", { granularity: "grapheme" });
type Run = { text: string; font: "Latin" | "Bengali"; width: number };
type Column = { label: string; width: number };

function number(value: number | null): string {
  return value === null ? "—" : Number.isInteger(value) ? String(value) : String(Number(value.toFixed(2)));
}

function layoutText(doc: PDFKit.PDFDocument, value: string, width: number, size: number): Run[][] {
  const lines: Run[][] = [[]];
  let lineWidth = 0;
  for (const { segment } of graphemes.segment(value)) {
    if (segment === "\n") { lines.push([]); lineWidth = 0; continue; }
    const font: Run["font"] = BENGALI.test(segment) ? "Bengali" : "Latin";
    doc.font(font).fontSize(size);
    const segmentWidth = doc.widthOfString(segment);
    if (lineWidth + segmentWidth > width && lineWidth > 0) { lines.push([]); lineWidth = 0; }
    const line = lines[lines.length - 1];
    const previous = line[line.length - 1];
    if (previous?.font === font) { previous.text += segment; previous.width += segmentWidth; }
    else line.push({ text: segment, font, width: segmentWidth });
    lineWidth += segmentWidth;
  }
  return lines;
}

function drawLines(doc: PDFKit.PDFDocument, lines: Run[][], x: number, y: number, size: number): void {
  lines.forEach((line, lineIndex) => {
    let offset = 0;
    for (const run of line) {
      doc.font(run.font).fontSize(size).fillColor("black").text(run.text, x + offset, y + lineIndex * LINE_HEIGHT, { lineBreak: false });
      offset += run.width;
    }
  });
}

export async function renderAnalyticsPdf(view: AnalyticsView, component?: string): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", margin: MARGIN, info: { Title: "CampusCare analytics report", Author: "CampusCare" } });
  doc.registerFont("Latin", fileURLToPath(new URL("../assets/fonts/NotoSans-Regular.ttf", import.meta.url)));
  doc.registerFont("Bengali", fileURLToPath(new URL("../assets/fonts/NotoSansBengali-Regular.ttf", import.meta.url)));
  const chunks: Buffer[] = [];
  const completed = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  let y = MARGIN;
  let pageNumber = 1;
  const pageWidth = doc.page.width - 2 * MARGIN;
  function footer(): void {
    doc.font("Latin").fontSize(8).fillColor("gray").text(`CampusCare analytics · Page ${pageNumber}`, MARGIN, doc.page.height - 29, { lineBreak: false });
  }
  function nextPage(): void {
    footer();
    doc.addPage();
    pageNumber += 1;
    y = MARGIN;
    doc.font("Latin").fontSize(10).fillColor("gray").text("CampusCare analytics · continued", MARGIN, y, { lineBreak: false });
    y += 28;
  }
  function ensure(height: number): boolean {
    if (y + height <= doc.page.height - MARGIN - 10) return false;
    nextPage();
    return true;
  }
  function section(title: string, note?: string): void {
    ensure(55);
    y += 14;
    doc.font("Latin").fontSize(14).fillColor("black").text(title, MARGIN, y, { lineBreak: false });
    y += 22;
    if (note) { doc.font("Latin").fontSize(9).fillColor("gray").text(note, MARGIN, y, { lineBreak: false }); y += 18; }
  }
  function table(columns: Column[], rows: string[][], emptyMessage: string): void {
    const drawHeader = (): void => {
      ensure(36);
      let x = MARGIN;
      for (const column of columns) {
        const lines = layoutText(doc, column.label, column.width - 6, 8);
        drawLines(doc, lines, x, y + 3, 8);
        x += column.width;
      }
      y += 32;
      doc.strokeColor("gray").lineWidth(0.5).moveTo(MARGIN, y).lineTo(MARGIN + pageWidth, y).stroke();
    };
    drawHeader();
    if (!rows.length) {
      doc.font("Latin").fontSize(9).fillColor("gray").text(emptyMessage, MARGIN, y + 8, { lineBreak: false });
      y += 30;
      return;
    }
    for (const row of rows) {
      const cells = row.map((value, index) => layoutText(doc, value, columns[index].width - 6, 9));
      const height = Math.max(24, Math.max(...cells.map((lines) => lines.length)) * LINE_HEIGHT + 10);
      if (ensure(height)) drawHeader();
      let x = MARGIN;
      cells.forEach((lines, index) => { drawLines(doc, lines, x, y + 6, 9); x += columns[index].width; });
      y += height;
      doc.strokeColor("gray").lineWidth(0.25).moveTo(MARGIN, y).lineTo(MARGIN + pageWidth, y).stroke();
    }
    y += 7;
  }

  const snapshot = new Intl.DateTimeFormat("en-GB", {
    timeZone: ANALYTICS_TIME_ZONE, dateStyle: "medium", timeStyle: "short",
  }).format(new Date(view.snapshotAt));
  doc.font("Latin").fontSize(21).fillColor("black").text("Analytics report", MARGIN, y, { lineBreak: false });
  y += 34;
  for (const [label, value] of [
    ["Scope", view.scopeLabel], ["Selected component", selectedAnalyticsScope(view, component)],
    ["Snapshot", `${snapshot} · ${ANALYTICS_TIME_ZONE}`],
  ]) {
    const lines = layoutText(doc, `${label}: ${value}`, pageWidth, 10);
    drawLines(doc, lines, MARGIN, y, 10);
    y += lines.length * LINE_HEIGHT + 5;
  }

  section("Summary", "Current workload and all-time closure metrics");
  table([{ label: "Metric", width: 310 }, { label: "Value", width: 205 }], [
    ["Open cases", number(view.summary.openCount)],
    ["Overdue cases", number(view.summary.overdueCount)],
    ["Average open age (hours)", number(view.summary.averageOpenAgeHours)],
    ["Median turn-around (hours)", number(view.summary.medianTurnaroundHours)],
    ["Closed cases in median", number(view.summary.closedCount)],
  ], "No summary data");

  section("Monthly turn-around", "Latest 12 closure months in Asia/Dhaka; current month is partial");
  const values = view.monthlyTrend.map((month) => month.medianDays);
  if (values.some((value) => value !== null)) {
    ensure(125);
    const left = MARGIN + 18;
    const top = y + 8;
    const chartWidth = pageWidth - 36;
    const chartHeight = 74;
    const max = Math.max(...values.filter((value): value is number => value !== null), 1);
    doc.font("Latin").fontSize(7).fillColor("gray").text(`${number(max)} d`, MARGIN, top - 5, { lineBreak: false });
    doc.strokeColor("gray").lineWidth(0.4).moveTo(left, top + chartHeight).lineTo(left + chartWidth, top + chartHeight).stroke();
    let previous: { x: number; y: number } | null = null;
    values.forEach((value, index) => {
      const x = left + index * chartWidth / 11;
      if (value === null) { previous = null; return; }
      const point = { x, y: top + chartHeight - value / max * chartHeight };
      if (previous) doc.strokeColor("black").lineWidth(1.3).moveTo(previous.x, previous.y).lineTo(point.x, point.y).stroke();
      doc.fillColor("black").circle(point.x, point.y, 2.2).fill();
      previous = point;
    });
    view.monthlyTrend.forEach((month, index) => {
      const x = left + index * chartWidth / 11;
      doc.font("Latin").fontSize(7).fillColor("gray").text(month.label, x - 10, top + chartHeight + 7, { width: 24, align: "center", lineBreak: false });
    });
    y += 108;
  }
  table([{ label: "Closure month", width: 220 }, { label: "Median days", width: 145 }, { label: "Closed cases", width: 150 }],
    view.monthlyTrend.map((month) => [month.fullLabel, number(month.medianDays), number(month.closedCount)]), "No monthly records");

  section("Workload and turn-around by component", "Current component attribution; durations in hours");
  table([
    { label: "Component", width: 199 }, { label: "Open", width: 48 }, { label: "Overdue", width: 58 },
    { label: "Avg. open age", width: 76 }, { label: "Median", width: 75 }, { label: "Closed", width: 59 },
  ], view.componentRows.map((row) => [row.name, number(row.openCount), number(row.overdueCount), number(row.averageOpenAgeHours), number(row.medianTurnaroundHours), number(row.closedCount)]), "No components in this scope");

  section("Recurring-report indicators", "Merged duplicates and co-signers are separate, overlapping signals");
  table([
    { label: "Component", width: 245 }, { label: "Category", width: 120 },
    { label: "Merged", width: 75 }, { label: "Co-signers", width: 75 },
  ], view.recurring.map((row) => [row.componentName, row.category, number(row.mergedCount), number(row.cosignerCount)]), "No recurring reports in this scope");

  ensure(45);
  doc.font("Latin").fontSize(8).fillColor("gray").text("Aggregate data only. No complaint text, feedback, identities, or case links.", MARGIN, y + 12, { lineBreak: false });
  footer();
  doc.end();
  return completed;
}
