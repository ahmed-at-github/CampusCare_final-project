import type { ReactElement } from "react";
import { ChevronDown } from "lucide-react";
import type { ComponentAnalytics } from "./analytics-types";
import { formatCount, formatDays } from "./format";

export function ComponentTurnaround({ rows }: { rows: ComponentAnalytics[] }): ReactElement {
  const sorted = [...rows].sort((a, b) => (b.medianTurnaroundHours ?? -1) - (a.medianTurnaroundHours ?? -1) || a.name.localeCompare(b.name));
  const maximum = Math.max(...rows.map((row) => row.medianTurnaroundHours ?? 0), 1);
  return <details className="panel analytics-component-turnaround analytics-collapsible" open>
    <summary className="analytics-section-heading"><div><h2>Turn-around by component</h2><p>All-time median · Resolved and Rejected</p></div><ChevronDown size={18} aria-hidden="true" /></summary>
    <ul className="analytics-component-list">{sorted.map((row) => <li key={row.key}>
      <div className="analytics-component-value"><strong>{row.name}</strong><span><b>{formatDays(row.medianTurnaroundHours)}</b> {row.medianTurnaroundHours === null ? "" : "days"}</span></div>
      <div className="analytics-median-track" aria-hidden="true"><span style={{ inlineSize: `${(row.medianTurnaroundHours ?? 0) / maximum * 100}%` }} /></div>
      <p>{row.closedCount ? `${formatCount(row.closedCount)} closed cases` : "No closed cases yet"}</p>
    </li>)}</ul>
    <p className="analytics-footnote">A median uses individual case durations, including time before a transfer.</p>
  </details>;
}
