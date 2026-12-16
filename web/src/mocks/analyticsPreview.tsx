import { StrictMode, useState, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { GraduationCap } from "lucide-react";
import { MOCK_USER_ROLE, MOCK_USER_ROLES, type MockUserRole } from "@cmp3/shared";
import { AnalyticsDashboard } from "../components/analytics/AnalyticsDashboard";
import { getAnalyticsPreview } from "./analytics";
import type { AnalyticsState } from "../components/analytics/analytics-types";
import "../styles.css";

const STATES: AnalyticsState[] = ["ready", "loading", "error", "empty"];

function AnalyticsPreview(): ReactElement {
  const [role, setRole] = useState<MockUserRole>(MOCK_USER_ROLE.ADMIN);
  const [state, setState] = useState<AnalyticsState>("ready");
  const [componentKey, setComponentKey] = useState("");
  const [exporting, setExporting] = useState<"csv" | "pdf" | null>(null);
  const [exportMessage, setExportMessage] = useState("");
  function previewExport(format: "csv" | "pdf"): void {
    setExportMessage("");
    setExporting(format);
    window.setTimeout(() => {
      setExporting(null);
      setExportMessage(`${format.toUpperCase()} preview complete. Live downloads will use a fresh authorized snapshot.`);
    }, 900);
  }
  return <>
    <header className="analytics-preview-header"><a href="/" aria-label="CampusCare home"><GraduationCap size={25} aria-hidden="true" /><strong>CampusCare</strong></a><span>Feature 20 · UI preview</span></header>
    <section className="panel analytics-preview-controls" aria-labelledby="analytics-preview-controls-title">
      <div><h2 id="analytics-preview-controls-title">Preview controls</h2><p>Fictional memberships: Owner belongs to CSE and Engineering; Assigned Resolver belongs to CSE. Controls are for this standalone preview.</p></div>
      <label>View as<select value={role} onChange={(event): void => { setRole(MOCK_USER_ROLES.find((value) => value === event.currentTarget.value) ?? MOCK_USER_ROLE.ADMIN); setComponentKey(""); }}>{MOCK_USER_ROLES.map((value) => <option key={value}>{value}</option>)}</select></label>
      <label>Data state<select value={state} onChange={(event): void => setState(STATES.find((value) => value === event.currentTarget.value) ?? "ready")}>{STATES.map((value) => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}</select></label>
    </section>
    <AnalyticsDashboard preview data={getAnalyticsPreview(role, componentKey, state === "empty")} selectedComponent={componentKey} onComponentChange={setComponentKey} state={role === MOCK_USER_ROLE.STUDENT ? "forbidden" : state} onRetry={(): void => { setState("ready"); setComponentKey(""); }} onExport={previewExport} exporting={exporting} exportMessage={exportMessage} />
  </>;
}

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Analytics preview root was not found");
createRoot(rootElement).render(<StrictMode><AnalyticsPreview /></StrictMode>);
