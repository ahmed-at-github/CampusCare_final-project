import { useState } from "react";
import { createRoot } from "react-dom/client";
import { ResponsibleViewersPanel, type ResponsibleViewer } from "../components/complaints/ResponsibleViewersPanel";
import "../styles.css";

const candidates: ResponsibleViewer[] = [
  { id: "1", name: "Nadia Karim", title: "Senior Teacher", component: "CSE Department" },
  { id: "2", name: "Rafi Hasan", title: "Department Officer", component: "CSE Department" },
  { id: "3", name: "Samira Rahman", title: "Senior Resolver", component: "CSE Department" },
  { id: "4", name: "Tariq Alam", title: "Faculty Coordinator", component: "Faculty of Engineering" },
];

type PreviewState = "owner" | "reader" | "closed" | "loading" | "empty" | "error";

function Preview() {
  const [state, setState] = useState<PreviewState>("owner");
  const [viewers, setViewers] = useState<ResponsibleViewer[]>(candidates.slice(0, 2));
  const [pending, setPending] = useState(false);
  return <main className="page-shell responsible-viewers-preview"><div className="page-heading"><div><span className="eyebrow">Fictional UI preview</span><h1>Responsible viewers</h1><p>Review the complaint detail panel at phone and desktop sizes. This preview makes no API requests.</p></div></div>
    <div className="responsible-viewers-preview-modes" role="group" aria-label="Preview state">{(["owner", "reader", "closed", "loading", "empty", "error"] as const).map((mode) => <button type="button" key={mode} className={state === mode ? "is-active" : ""} aria-pressed={state === mode} onClick={() => setState(mode)}>{mode}</button>)}</div>
    <div className="responsible-viewers-preview-layout"><section className="panel"><div className="panel-heading"><div><h2>Complaint CMP-PREVIEW-024</h2><p>Academic · CSE Department · In progress</p></div></div><p>A student reported a course registration issue and attached supporting documents. The Owner may give involved staff read access without assigning them a task.</p></section>
      <ResponsibleViewersPanel key={state} viewers={state === "empty" ? [] : viewers} candidates={candidates} canManage={state !== "reader"} isOpen={state !== "closed"} loading={state === "loading"} error={state === "error" ? "Responsible viewers could not be loaded." : undefined} pending={pending} onRetry={() => setState("owner")} onSave={(ids) => new Promise((resolve) => { setPending(true); window.setTimeout(() => { setViewers(candidates.filter((candidate) => ids.includes(candidate.id))); setPending(false); resolve(); }, 500); })} /></div>
  </main>;
}

createRoot(document.getElementById("root")!).render(<Preview />);

if (new URLSearchParams(window.location.search).get("state") === "editor") {
  window.setTimeout(() => document.querySelector<HTMLButtonElement>(".responsible-viewers > button")?.click(), 250);
}
