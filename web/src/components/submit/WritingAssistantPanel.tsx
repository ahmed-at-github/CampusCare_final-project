import { useEffect, useState } from "react";
import { Bot, CircleHelp, LockKeyhole, ShieldCheck, Sparkles } from "lucide-react";
import type { AiAssistResponse } from "@cmp3/shared";
import { getCurrentUser } from "../../api/auth";
import { getAiAssistStatus, recordAiSuggestionAction, requestAiAssistance } from "../../api/ai";

type AssistantFeature = "rewrite" | "missing_info" | "anonymity_warning";
type PanelState = "idle" | "disclosure" | "loading" | "suggestion" | "unavailable";

const featureLabels: Record<AssistantFeature, string> = {
  rewrite: "Rewrite for clarity",
  missing_info: "Find missing details",
  anonymity_warning: "Check anonymity",
};

export function WritingAssistantPanel({ body, onApply }: { body: string; onApply: (body: string) => void }) {
  const [state, setState] = useState<PanelState>("idle");
  const [feature, setFeature] = useState<AssistantFeature>("rewrite");
  const [result, setResult] = useState<AiAssistResponse | null>(null);
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [studentId, setStudentId] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([getCurrentUser(), getAiAssistStatus()])
      .then(([user, status]) => {
        if (!active) return;
        setStudentId(user.id);
        setAcknowledged(window.localStorage.getItem(`campuscare.aiDisclosure.v2.${user.id}`) === "accepted");
        setEnabled(status.enabled);
        if (!status.enabled) setState("unavailable");
      })
      .catch(() => { if (active) { setEnabled(false); setState("unavailable"); } });
    return () => { active = false; };
  }, []);

  async function runFeature(nextFeature: AssistantFeature) {
    setFeature(nextFeature);
    setEditing(false);
    setResult(null);
    setDraft("");
    setState("loading");
    try {
      const response = await requestAiAssistance(body, nextFeature);
      if (!response.available) { setState("unavailable"); return; }
      setResult(response);
      setDraft(response.suggestion ?? "");
      setState("suggestion");
    } catch {
      setState("unavailable");
    }
  }

  function request(nextFeature: AssistantFeature) {
    if (enabled !== true || !body.trim()) return;
    setFeature(nextFeature);
    setState(acknowledged ? "loading" : "disclosure");
    if (acknowledged) void runFeature(nextFeature);
  }

  function acceptDisclosure() {
    if (!studentId) return;
    window.localStorage.setItem(`campuscare.aiDisclosure.v2.${studentId}`, "accepted");
    setAcknowledged(true);
    void runFeature(feature);
  }

  function resolveSuggestion(action: "accepted" | "edited" | "dismissed") {
    void recordAiSuggestionAction(feature, action).catch(() => undefined);
    if (action === "accepted" || action === "edited") onApply(draft);
    setState("idle");
  }

  function dismissGuidance() {
    void recordAiSuggestionAction(feature, "dismissed").catch(() => undefined);
    setState("idle");
  }

  return <section className="submit-card assistant-card" aria-labelledby="writing-assistant-heading">
    <span className="assistant-icon"><Sparkles size={18} /></span>
    <div className="assistant-title"><h2 id="writing-assistant-heading">Writing assistant</h2><span className="coming-soon">Optional</span></div>
    <p>Get help making your complaint clear and complete. You choose whether to use any suggestion.</p>
    <div className="assistant-actions" aria-label="Writing assistant actions">
      <button type="button" onClick={() => request("rewrite")} disabled={!body.trim() || enabled !== true || state === "loading"}><Bot size={15} /> Rewrite for clarity</button>
      <button type="button" onClick={() => request("missing_info")} disabled={!body.trim() || enabled !== true || state === "loading"}><CircleHelp size={15} /> Find missing details</button>
      <button type="button" onClick={() => request("anonymity_warning")} disabled={!body.trim() || enabled !== true || state === "loading"}><ShieldCheck size={15} /> Check anonymity</button>
    </div>
    {enabled === null && <small className="assistant-disabled" role="status">Checking assistant availability…</small>}
    {enabled === false && <small className="assistant-disabled" role="status">The assistant is unavailable right now. You can still complete and submit your complaint.</small>}
    {enabled === true && !body.trim() && <small className="assistant-disabled">Add complaint details to use the assistant.</small>}
    {state === "disclosure" && <div className="assistant-result assistant-disclosure" role="group" aria-label="AI service disclosure">
      <b>Before you use the assistant</b>
      <p>Your complaint text will be sent to Google Gemini 2.5 Flash. It may contain details that identify you, even if you choose anonymous submission. The assistant is optional and will not submit or change your complaint.</p>
      <div className="assistant-result-actions"><button type="button" onClick={acceptDisclosure}>Continue</button><button type="button" onClick={() => setState("idle")}>Cancel</button></div>
    </div>}
    {state === "loading" && <div className="assistant-result" role="status">Preparing a {featureLabels[feature].toLowerCase()} suggestion…</div>}
    {state === "suggestion" && result && <div className="assistant-result" aria-live="polite">
      <b>{featureLabels[feature]}</b>
      {feature === "rewrite" ? result.suggestion ? <>
        {editing ? <textarea aria-label="Edit suggested complaint text" value={draft} onChange={(event) => setDraft(event.target.value)} rows={6} maxLength={20_000} /> : <p className="assistant-suggestion-text">{result.suggestion}</p>}
        <div className="assistant-result-actions"><button type="button" onClick={() => resolveSuggestion(editing ? "edited" : "accepted")} disabled={!draft.trim() || draft.length > 20_000}>{editing ? "Apply edited text" : "Accept"}</button><button type="button" onClick={() => setEditing(true)} disabled={editing}>Edit</button><button type="button" onClick={() => resolveSuggestion("dismissed")}>Dismiss</button></div>
      </> : <><p>No rewrite suggestion is available for this text. Your original complaint is unchanged.</p><div className="assistant-result-actions"><button type="button" onClick={() => resolveSuggestion("dismissed")}>Dismiss</button></div></>
        : result.items.length ? <><ul className="assistant-guidance">{result.items.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul><div className="assistant-result-actions"><button type="button" onClick={dismissGuidance}>Dismiss</button></div></>
          : <><p>No additional guidance is available. Your complaint is unchanged.</p><div className="assistant-result-actions"><button type="button" onClick={dismissGuidance}>Dismiss</button></div></>}
    </div>}
    {state === "unavailable" && enabled === true && <div className="assistant-result assistant-unavailable" role="status"><b>Assistant unavailable</b><p>You can continue writing and submit your complaint normally.</p><button type="button" onClick={() => setState("idle")}>Dismiss</button></div>}
    <small className="assistant-disabled"><LockKeyhole size={12} /> Your text is sent only when you request writing help.</small>
  </section>;
}
