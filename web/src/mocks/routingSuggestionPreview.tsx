import { useState } from "react";
import { createRoot } from "react-dom/client";
import { RoutingSuggestionPanel } from "../components/shared/RoutingSuggestionPanel";
import "../styles.css";

const originalFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = String(input);
  const send = (data: unknown) => new Response(JSON.stringify({ data }), { status: 200, headers: { "Content-Type": "application/json" } });
  if (url.endsWith("/routing-suggestions/status")) return send({ studentEnabled: true, ccmEnabled: true });
  if (url.endsWith("/auth/csrf")) return send({ csrfToken: "preview-only" });
  if (url.endsWith("/routing-suggestions/draft") || url.includes("/routing-suggestions/ccm/")) {
    const text = JSON.parse(String(init?.body ?? "{}")) as { text?: string };
    const noResult = text.text?.includes("nothing to suggest") ?? false;
    return send({ available: true, isGrievance: !noResult, grievanceScore: noResult ? 0.18 : 0.69, categories: noResult ? [] : ["Academic", "Administration"], rankedCategories: noResult ? [] : [
      { label: "Academic", score: 0.81 },
      { label: "Administration", score: 0.62 },
      { label: "Financial", score: 0.18 },
      { label: "Proctorial", score: 0.09 },
      { label: "Transportation", score: 0.04 },
    ] });
  }
  return originalFetch(input, init);
};

const sample = "The student portal does not show my courses, and the exam registration deadline is approaching. I contacted the department office yesterday but have not received guidance on how to register.";
const previewState = new URLSearchParams(window.location.search).get("state");

function Preview() {
  const [text, setText] = useState(previewState === "negative" ? "nothing to suggest" : sample);
  return <main className="page-shell submit-page routing-preview">
    <div className="page-heading"><div><span className="eyebrow">Fictional UI preview</span><h1>Category suggestion</h1><p>Requests are handled by the browser preview only. No complaint is sent or saved.</p></div></div>
    <div className="routing-preview-grid">
      <section className="submit-card"><div className="submit-section-heading"><span className="submit-step">2</span><div><h2>Tell us what happened</h2><p>Include the key details so the team can understand your concern.</p></div></div><label htmlFor="routing-preview-text">Complaint details</label><textarea id="routing-preview-text" rows={6} value={text} onChange={(event) => setText(event.target.value)} /><RoutingSuggestionPanel scope="student" text={text} /></section>
      <section className="panel"><div className="panel-heading"><div><h2>Forward to a component</h2><p>The component’s Senior Resolver will become the case Owner.</p></div></div><RoutingSuggestionPanel scope="ccm" trackingId="CMP-PREVIEW-001" text={sample} /><label htmlFor="routing-preview-destination">Destination component</label><select id="routing-preview-destination" defaultValue=""><option value="">Choose a component</option><option value="department">CSE Department</option><option value="office">Controller of Examinations Office</option></select></section>
    </div>
  </main>;
}

createRoot(document.getElementById("root")!).render(<Preview />);

if (previewState === "result" || previewState === "negative") {
  window.setTimeout(() => {
    const buttons = [...document.querySelectorAll<HTMLButtonElement>(".routing-suggestion-button")];
    buttons.forEach((button) => button.click());
    window.setTimeout(() => document.querySelector<HTMLButtonElement>(".routing-suggestion-confirm button")?.click(), 100);
  }, 300);
}
