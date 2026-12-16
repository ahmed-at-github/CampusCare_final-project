import type { ReactElement } from "react";
import { CircleAlert, Clock3, FolderOpen, LockKeyhole, ShieldCheck, Timer, TriangleAlert } from "lucide-react";
import { Button } from "../ui/button";
import type { AnalyticsState, AnalyticsView } from "./analytics-types";
import { formatCount, formatDays, formatSnapshot } from "./format";
import { TurnaroundTrend } from "./TurnaroundTrend";
import { ComponentTurnaround } from "./ComponentTurnaround";
import { WorkloadTable } from "./WorkloadTable";
import { RecurringIssues } from "./RecurringIssues";
import { AnalyticsExportMenu } from "./AnalyticsExportMenu";
import "./analytics.css";

type Props = {
  data: AnalyticsView | null;
  selectedComponent: string;
  onComponentChange: (key: string) => void;
  state: AnalyticsState;
  onRetry: () => void;
  onExport?: (format: "csv" | "pdf") => void;
  exporting?: "csv" | "pdf" | null;
  exportMessage?: string;
  preview?: boolean;
};

export function AnalyticsDashboard({ data, selectedComponent, onComponentChange, state, onRetry, onExport, exporting = null, exportMessage, preview = false }: Props): ReactElement {
  const components = data?.components ?? [];
  const selectedName = components.find((component) => component.key === selectedComponent)?.name ?? (data?.scopeLabel === "All components" ? "All components" : "All your components");
  const summary = data?.summary ?? { openCount: 0, overdueCount: 0, averageOpenAgeHours: null, medianTurnaroundHours: null, closedCount: 0 };
  const isReady = state === "ready" || state === "empty";
  const stats = [
    { label: "Open cases", value: formatCount(summary.openCount), suffix: "", note: "Under current responsibility", icon: FolderOpen, tone: "accent" },
    { label: "Overdue cases", value: formatCount(summary.overdueCount), suffix: "", note: "Open and past their deadline", icon: TriangleAlert, tone: "error" },
    { label: "Median turn-around", value: formatDays(summary.medianTurnaroundHours), suffix: summary.medianTurnaroundHours === null ? "" : "days", note: `${formatCount(summary.closedCount)} closed cases · all time`, icon: Timer, tone: "accent" },
    { label: "Average open age", value: formatDays(summary.averageOpenAgeHours), suffix: summary.averageOpenAgeHours === null ? "" : "days", note: "From submission to this snapshot", icon: Clock3, tone: "info" },
  ];

  return <main className="page-shell analytics-page">
    <div className="page-heading"><div><span className="eyebrow"><i className="eyebrow-dot" />SERVICE PERFORMANCE</span><h1>Analytics</h1><p>Understand workload, handling time and repeated reports.</p></div><span className="analytics-privacy"><ShieldCheck size={16} aria-hidden="true" />Aggregate data only</span></div>
    {preview && <div className="analytics-preview-notice" role="note"><span>UI preview</span><p>Fictional sample data. Filters explore the approved calculations; these are not live university figures.</p></div>}

    {state === "forbidden" ? <section className="panel analytics-state" aria-labelledby="analytics-access-title"><LockKeyhole size={26} aria-hidden="true" /><h2 id="analytics-access-title">Analytics is unavailable in this scope</h2><p>Your account does not currently have access to these analytics. Resolvers and owners need a current component membership.</p><Button variant="secondary" onClick={onRetry}>{selectedComponent ? "Clear filter" : "Try again"}</Button></section> : <>
      <section className="panel analytics-toolbar" aria-label="Analytics filters">
        <div className="analytics-filter"><label htmlFor="analytics-component-filter">Component</label><select id="analytics-component-filter" value={selectedComponent} onChange={(event): void => onComponentChange(event.currentTarget.value)} aria-describedby="analytics-scope-note" disabled={!data || state === "loading"}>
          <option value="">{!data ? "All available components" : data.scopeLabel === "All components" ? "All components" : "All your components"}</option>{components.map((component) => <option key={component.key} value={component.key}>{component.name}</option>)}
          {selectedComponent && !components.some((component) => component.key === selectedComponent) && <option value={selectedComponent}>Selected component</option>}
        </select><p id="analytics-scope-note">{!data ? "Components are shown after your access is checked." : data.scopeLabel === "All components" ? "CCM and Admin can view all components." : "Only your current resolver membership components."}</p></div>
        <div className="analytics-snapshot"><span>{preview ? "Sample snapshot" : "Snapshot"} · Asia/Dhaka</span>{data ? <time dateTime={data.snapshotAt}>{formatSnapshot(data.snapshotAt)}</time> : <span>—</span>}{selectedComponent && <Button variant="secondary" onClick={(): void => onComponentChange("")}>Clear filter</Button>}</div>
      </section>
      {onExport && <div className="analytics-export-row"><div><strong>Export report</strong><p>Download all aggregate sections for this scope. Each file uses a fresh access check and snapshot.</p></div><AnalyticsExportMenu available={isReady && !!data} exporting={exporting} onExport={onExport} /></div>}
      {onExport && (exportMessage || exporting) && <p className="analytics-export-message" role="status" aria-live="polite">{exportMessage || `Preparing ${exporting?.toUpperCase()} report…`}</p>}
      <div className="analytics-selection" role="status" aria-atomic="true">{state === "loading" ? "Loading analytics…" : state === "error" ? "Analytics unavailable" : `Showing ${selectedName}`}</div>
      {state === "loading" ? <section className="panel analytics-state" aria-busy="true" aria-label="Loading analytics"><span className="analytics-loading-symbol" aria-hidden="true" /><h2>Loading analytics</h2><p>Preparing workload and turn-around summaries.</p></section>
        : state === "error" ? <section className="panel analytics-state" aria-labelledby="analytics-error-title"><CircleAlert size={26} aria-hidden="true" /><h2 id="analytics-error-title">Analytics couldn’t be loaded</h2><p role="alert">Try again to load this component’s summaries.</p><Button variant="secondary" onClick={onRetry}>Try again</Button></section>
          : isReady && data && <>
            <div className="analytics-stat-grid">{stats.map(({ label, value, suffix, note, icon: Icon, tone }) => <section className={`panel analytics-stat analytics-stat-${tone}`} key={label} aria-label={label}><div className="analytics-stat-label"><span>{label}</span><Icon size={17} aria-hidden="true" /></div><p className="analytics-stat-value">{value}{suffix && <span>{suffix}</span>}</p><p className="analytics-stat-note">{note}</p></section>)}</div>
            {!data.hasComplaints ? <section className="panel analytics-state"><FolderOpen size={26} aria-hidden="true" /><h2>No complaints in this scope yet</h2><p>Workload, turn-around and recurring-issue indicators will appear when complaints are recorded.</p></section>
              : <><div className="analytics-turnaround-grid"><TurnaroundTrend months={data.monthlyTrend} /><ComponentTurnaround rows={data.componentRows} /></div><WorkloadTable rows={data.componentRows} /><RecurringIssues indicators={data.recurring} /></>}
            <details className="panel analytics-methodology"><summary>How these figures are calculated</summary><dl><div><dt>Scope and attribution</dt><dd>Each complaint counts once under its current responsible component. Forwarding changes that attribution. Shared subtasks do not add the complaint to other components’ totals.</dd></div><div><dt>Turn-around</dt><dd>Elapsed time from submission to closure, including weekends and time awaiting information. Includes Resolved and Rejected outcomes; merged duplicates are excluded. The overall median uses individual cases, rather than averaging component medians.</dd></div><div><dt>Monthly trend</dt><dd>Cases are grouped by closure month in Asia/Dhaka. The latest 12 calendar months are shown. Months without closures have no median; the current month is incomplete.</dd></div><div><dt>Open workload</dt><dd>Cases remain open until Closed or Merged. Overdue means the deadline has passed. Average open age is measured from submission, including cases without a deadline.</dd></div><div><dt>Repeated reports</dt><dd>Counts are grouped by the surviving case’s current component and submitted category. Merged duplicates and co-signers are separate signals and may overlap.</dd></div><div><dt>Data visibility</dt><dd>Summaries contain no complaint text, written feedback, identities or links to individual cases. Component summaries and recurring counts use all available records.</dd></div></dl></details>
          </>}
    </>}
  </main>;
}
