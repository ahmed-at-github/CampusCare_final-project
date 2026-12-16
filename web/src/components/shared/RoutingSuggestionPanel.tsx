import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import type { RoutingSuggestionResponse } from "@cmp3/shared";
import { getRoutingSuggestionStatus, suggestCcmCase, suggestDraft } from "../../api/routingSuggestions";

type Props = { scope: "student"; text: string } | { scope: "ccm"; trackingId: string; text: string };
type PanelState = "idle" | "confirm" | "loading" | "result" | "error";
const scorePercent = (score: number) => `${(score * 100).toFixed(1)}%`;

export function RoutingSuggestionPanel(props: Props) {
  const [enabled, setEnabled] = useState(false);
  const [state, setState] = useState<PanelState>("idle");
  const [result, setResult] = useState<RoutingSuggestionResponse | null>(null);
  const requestController = useRef<AbortController | null>(null);
  const generation = useRef(0);
  const requestKey = props.scope === "student" ? props.text : `${props.trackingId}:${props.text}`;

  useEffect(() => {
    const controller = new AbortController();
    getRoutingSuggestionStatus(controller.signal)
      .then((status) => setEnabled(props.scope === "student" ? status.studentEnabled : status.ccmEnabled))
      .catch(() => { if (!controller.signal.aborted) setEnabled(false); });
    return () => controller.abort();
  }, [props.scope]);

  useEffect(() => {
    generation.current += 1;
    requestController.current?.abort();
    setResult(null);
    setState("idle");
    return () => {
      generation.current += 1;
      requestController.current?.abort();
    };
  }, [requestKey]);

  async function run() {
    const controller = new AbortController();
    requestController.current?.abort();
    requestController.current = controller;
    const current = ++generation.current;
    setState("loading");
    setResult(null);
    try {
      const response = props.scope === "student"
        ? await suggestDraft(props.text, controller.signal)
        : await suggestCcmCase(props.trackingId, controller.signal);
      if (controller.signal.aborted || current !== generation.current) return;
      if (!response.available) { setState("error"); return; }
      setResult(response);
      setState("result");
    } catch {
      if (!controller.signal.aborted && current === generation.current) setState("error");
    }
  }

  if (!enabled) return null;
  return <section className="routing-suggestion" aria-label="Category suggestion">
    <div className="routing-suggestion-heading"><Sparkles size={16} aria-hidden="true" /><strong>Category suggestion</strong></div>
    <p>The model suggests broad categories, not a specific component. You choose where the complaint goes.</p>
    {props.scope === "student" && <p className="routing-suggestion-privacy">Your complaint text may identify you. It is sent to a separate model service only when you continue.</p>}
    {state !== "confirm" && state !== "result" && <button type="button" className="routing-suggestion-button" disabled={!props.text.trim() || state === "loading"} onClick={() => props.scope === "student" ? setState("confirm") : void run()}>{state === "loading" ? "Checking…" : state === "error" ? "Try again" : "Get category suggestion"}</button>}
    {state === "confirm" && <div className="routing-suggestion-confirm" role="group" aria-label="Confirm model request"><p>Send your complaint text to the model service for a category suggestion?</p><div><button type="button" onClick={() => void run()}>Continue</button><button type="button" onClick={() => setState("idle")}>Cancel</button></div></div>}
    {state === "loading" && <p role="status">Checking the complaint text…</p>}
    {state === "result" && result && <div className="routing-suggestion-result" role="status">
      <div className="routing-suggestion-decision"><span>Grievance check</span><strong>{result.isGrievance ? "Yes" : "No"}</strong><span>{result.grievanceScore === null ? "Score unavailable" : `${scorePercent(result.grievanceScore)} model score`}</span></div>
      {!result.isGrievance && <p>The model did not identify this text as a grievance, so it did not rank categories. You can still submit your complaint.</p>}
      {result.isGrievance && result.rankedCategories.length === 0 && <p>The model did not rank any categories. You can still choose a component and continue.</p>}
      {result.rankedCategories.length > 0 && <><strong className="routing-suggestion-rank-heading">Ranked categories</strong><ol className="routing-suggestion-ranked">{result.rankedCategories.map(({ label, score }) => <li key={label}><span>{label}{result.categories.includes(label) && <small>Suggested</small>}</span><strong>{scorePercent(score)}</strong></li>)}</ol></>}
      {result.isGrievance && result.categories.length === 0 && result.rankedCategories.length > 0 && <p>No category reached the model’s suggestion threshold. Review the ranking before choosing a component.</p>}
      <p className="routing-suggestion-score-note">These are model scores, not calibrated probabilities. A person decides the category and component.</p>
      <button type="button" className="routing-suggestion-button" onClick={() => props.scope === "student" ? setState("confirm") : void run()}>Check again</button>
    </div>}
    {state === "error" && <p className="routing-suggestion-error" role="alert">Category suggestions are unavailable right now. You can continue without one.</p>}
  </section>;
}
