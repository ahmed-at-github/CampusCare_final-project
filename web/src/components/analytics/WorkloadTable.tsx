import type { ReactElement } from "react";
import { ChevronDown } from "lucide-react";
import type { ComponentAnalytics } from "./analytics-types";
import { formatCount, formatDays } from "./format";

export function WorkloadTable({ rows }: { rows: ComponentAnalytics[] }): ReactElement {
  const sorted = [...rows].sort((a, b) => b.overdueCount - a.overdueCount || b.openCount - a.openCount || a.name.localeCompare(b.name));
  return <details className="panel analytics-workload analytics-collapsible" open>
    <summary className="analytics-section-heading"><div><h2>Current workload</h2><p>Open cases under each currently responsible component</p></div><span className="analytics-period">Current snapshot</span><ChevronDown size={18} aria-hidden="true" /></summary>
    <div className="analytics-table-container"><table className="analytics-table analytics-responsive-table"><caption>Current workload by component</caption><thead><tr><th scope="col">Component</th><th scope="col">Open cases</th><th scope="col">Overdue</th><th scope="col">Average open age</th></tr></thead><tbody>{sorted.map((row) => <tr key={row.key}>
      <th scope="row">{row.name}</th><td data-label="Open cases">{formatCount(row.openCount)}</td><td data-label="Overdue"><span className={row.overdueCount ? "analytics-overdue" : ""}>{formatCount(row.overdueCount)}</span></td><td data-label="Average open age">{formatDays(row.averageOpenAgeHours)}{row.averageOpenAgeHours === null ? "" : " days"}</td>
    </tr>)}</tbody></table></div>
    <p className="analytics-footnote">Closed and merged cases are excluded. Cases without a deadline count as open, but cannot be overdue.</p>
  </details>;
}
