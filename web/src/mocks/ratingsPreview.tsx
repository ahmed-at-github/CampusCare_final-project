import { StrictMode, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { Check, GraduationCap, LockKeyhole, ShieldCheck } from "lucide-react";
import { COMPLAINT_STATUS, publicDescriptionExcerpt } from "@cmp3/shared";
import { Button } from "../components/ui/button";
import { StatusBadge } from "../components/shared/StatusBadge";
import { ComplaintRatingPanel } from "../components/complaints/ComplaintRatingPanel";
import { PublicRatingSummary } from "../components/complaints/PublicRatingSummary";
import { RATING_PREVIEW_RESPONSES, RATING_PREVIEW_VIEWS, useRatingsPreview } from "./ratings";
import "../styles.css";
import "./ratingsPreview.css";

function RatingsPreview(): ReactElement {
  const preview = useRatingsPreview();
  const publicView = preview.view === "Public dashboard";

  return <>
    <header className="rating-preview-header"><a href="/" aria-label="CampusCare home"><GraduationCap size={25} aria-hidden="true" /><strong>CampusCare</strong></a><span>Feature 14 · UI preview</span></header>
    <main className="page-shell rating-preview-page">
      <div className="page-heading"><div><span className="eyebrow"><i className="eyebrow-dot" />{publicView ? "COMMUNITY VIEW" : "CASE OUTCOME"}</span><h1>{publicView ? "Public dashboard" : "Rate the outcome"}</h1><p>{publicView ? "Scores from participants, with identities and written feedback kept private." : "Tell the team how the complaint was handled."}</p></div></div>
      <section className="panel rating-preview-controls" aria-labelledby="rating-preview-controls-title">
        <h2 id="rating-preview-controls-title">Preview controls</h2>
        <p>Fictional data only. Saves stay in this page and reset on reload.</p>
        <fieldset disabled={preview.saving}>
          <label>View as<select value={preview.view} onChange={(event) => preview.setView(RATING_PREVIEW_VIEWS.find((value) => value === event.currentTarget.value) ?? RATING_PREVIEW_VIEWS[0])}>{RATING_PREVIEW_VIEWS.map((view) => <option key={view}>{view}</option>)}</select></label>
          <label>Case status<select value={preview.status} onChange={(event) => preview.setStatus(event.currentTarget.value === COMPLAINT_STATUS.CLOSED ? COMPLAINT_STATUS.CLOSED : COMPLAINT_STATUS.IN_PROGRESS)}><option>{COMPLAINT_STATUS.CLOSED}</option><option>{COMPLAINT_STATUS.IN_PROGRESS}</option></select></label>
          <label>Outcome<select value={preview.outcome} onChange={(event) => preview.setOutcome(event.currentTarget.value === "Rejected" ? "Rejected" : "Resolved")}><option>Resolved</option><option>Rejected</option></select></label>
          <label>Public visibility<select value={preview.publicOptIn ? "Shared" : "Private"} onChange={(event) => preview.setPublicOptIn(event.currentTarget.value === "Shared")}><option>Shared</option><option>Private</option></select></label>
          <label>Response<select value={preview.response} onChange={(event) => preview.setResponse(RATING_PREVIEW_RESPONSES.find((value) => value === event.currentTarget.value) ?? RATING_PREVIEW_RESPONSES[0])}>{RATING_PREVIEW_RESPONSES.map((response) => <option key={response}>{response}</option>)}</select></label>
          <div className="rating-preview-reset"><Button variant="secondary" onClick={() => preview.reset()}>Reset sample</Button><Button variant="secondary" onClick={() => preview.reset(true)}>Clear ratings</Button></div>
        </fieldset>
      </section>

      {publicView ? <>
        <section className="public-privacy-notice" aria-label="Privacy information"><ShieldCheck size={20} aria-hidden="true" /><div><strong>Descriptions shared by choice</strong><p>Only opted-in complaints appear here. This fictional card shows 25% of its submitted description; Admin may choose up to 100%. Rating scores are averaged; written feedback and account identities are excluded.</p></div></section>
        <section className="panel"><div className="panel-heading"><div><h2>Shared complaints</h2><p>{preview.publicOptIn ? "1 shown" : "0 shown"}</p></div><span className="public-privacy-chip"><LockKeyhole size={14} aria-hidden="true" />Sign in required</span></div>
          {preview.publicOptIn ? <article className="public-complaint-card"><div className="public-card-topline"><div className="public-card-heading"><span className="public-category-label">Academic</span><h3>CSE Department</h3></div><StatusBadge status={preview.status} /></div><p className="public-description-preview">{publicDescriptionExcerpt("The laboratory equipment needs repair so scheduled practical sessions can run without interruptions.", 25)}</p><dl className="public-card-facts"><div><dt>Outcome</dt><dd>{preview.isClosed ? preview.outcome : "—"}</dd></div><div><dt>Co-signers</dt><dd>1</dd></div><div><dt>Participant rating</dt><dd><PublicRatingSummary {...preview.summary} /></dd></div></dl></article>
            : <p className="rating-empty">No complaints are shared yet.</p>}
        </section>
      </> : <div className="rating-preview-layout">
        <div className="rating-preview-main">
          <section className="panel rating-preview-case"><div className="panel-heading"><div><span className="rating-preview-tracking">CMP-PREVIEW-014</span><h2>Laboratory equipment needs repair</h2></div><StatusBadge status={preview.status} /></div><p>The laboratory equipment needs repair so scheduled practical sessions can run without interruptions.</p><dl><div><dt>Component</dt><dd>CSE Department</dd></div><div><dt>Current Owner</dt><dd>Chairman</dd></div><div><dt>Closed</dt><dd>{preview.isClosed ? "1 November 2026" : "Not closed"}</dd></div></dl>{preview.isClosed && <div className="rating-preview-resolution"><strong><Check size={16} aria-hidden="true" />{preview.outcome}</strong><p>{preview.outcome === "Resolved" ? "The equipment has been repaired and checked. Regular practical sessions have resumed." : "The requested replacement cannot be approved under the current allocation. The equipment inspection found it suitable for continued use."}</p></div>}</section>
          <ComplaintRatingPanel key={`${preview.view}-${preview.status}-${preview.publicOptIn}-${preview.revision}`} canEdit={preview.canEdit} isClosed={preview.isClosed} isParticipant={preview.isParticipant} ownRating={preview.ownRating} entries={preview.visibleEntries} summary={preview.summary} publicOptIn={preview.publicOptIn} onSave={preview.save} state={preview.response === "Loading" ? "loading" : preview.response === "Read error" ? "error" : "ready"} onRetry={() => preview.setResponse("Ready")} />
        </div>
        <aside className="panel rating-preview-privacy"><ShieldCheck size={22} aria-hidden="true" /><h2>Your feedback, with care</h2><p>Each complainer and co-signer has their own rating.</p><p>Written feedback is shared with the current Owner and currently assigned resolvers. Other participants cannot read it.</p><p>The public dashboard shows only the average score and number of ratings for shared complaints.</p><p>Existing anonymous identity protections continue to apply.</p></aside>
      </div>}
    </main>
  </>;
}

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Preview root was not found");
createRoot(rootElement).render(<StrictMode><RatingsPreview /></StrictMode>);
