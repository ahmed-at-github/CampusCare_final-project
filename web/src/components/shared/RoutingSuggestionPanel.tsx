import { useEffect, useRef, useState } from "react";
import { Sparkles, Tags } from "lucide-react";
import type { RoutingSuggestionResponse } from "@cmp3/shared";
import { getRoutingSuggestionStatus, suggestCcmCase, suggestDraft } from "../../api/routingSuggestions";

type Props = { scope: "student"; text: string; mobileDialog?: boolean } | { scope: "ccm"; trackingId: string; text: string };
type PanelState = "idle" | "confirm" | "loading" | "result" | "error";
const scorePercent = (score: number) => `${(score * 100).toFixed(1)}%`;

export function RoutingSuggestionPanel(props: Props) {
  const [enabled, setEnabled] = useState(false);
  const [state, setState] = useState<PanelState>("idle");
  const [result, setResult] = useState<RoutingSuggestionResponse | null>(null);
  const requestController = useRef<AbortController | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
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
  const panel = <section className="routing-suggestion" aria-label="Category suggestion">
    <div className="routing-suggestion-heading"><Sparkles size={16} aria-hidden="true" /><strong>Category suggestion</strong></div>
    <p>Get a broad category suggestion. You choose the destination.</p>
    {props.scope === "student" && <p className="routing-suggestion-privacy">Your text may identify you. Continue to send it to the model service.</p>}
    {state !== "confirm" && state !== "result" && <button type="button" className="routing-suggestion-button" disabled={!props.text.trim() || state === "loading"} onClick={() => props.scope === "student" ? setState("confirm") : void run()}>{state === "loading" ? "Checking…" : state === "error" ? "Try again" : "Suggest category"}</button>}
    {state === "confirm" && <div className="routing-suggestion-confirm" role="group" aria-label="Confirm model request"><p>Send your complaint text to the model service?</p><div><button type="button" onClick={() => void run()}>Continue</button><button type="button" onClick={() => setState("idle")}>Cancel</button></div></div>}
    {state === "loading" && <p role="status">Checking text…</p>}
    {state === "result" && result && <div className="routing-suggestion-result" role="status">
      <div className="routing-suggestion-decision"><span>Grievance check</span><strong>{result.isGrievance ? "Yes" : "No"}</strong><span>{result.grievanceScore === null ? "Score unavailable" : `${scorePercent(result.grievanceScore)} model score`}</span></div>
      {!result.isGrievance && <p>No grievance detected, so no categories were ranked. You can still continue.</p>}
      {result.isGrievance && result.rankedCategories.length === 0 && <p>No categories ranked. Choose a component to continue.</p>}
      {result.rankedCategories.length > 0 && <><strong className="routing-suggestion-rank-heading">Ranked categories</strong><ol className="routing-suggestion-ranked">{result.rankedCategories.map(({ label, score }) => <li key={label}><span>{label}{result.categories.includes(label) && <small>Suggested</small>}</span><strong>{scorePercent(score)}</strong></li>)}</ol></>}
      {result.isGrievance && result.categories.length === 0 && result.rankedCategories.length > 0 && <p>No category met the suggestion threshold. Review the ranking.</p>}
      <p className="routing-suggestion-score-note">Scores rank categories; they are not probabilities. You choose the destination.</p>
      <button type="button" className="routing-suggestion-button" onClick={() => props.scope === "student" ? setState("confirm") : void run()}>Check again</button>
    </div>}
    {state === "error" && <p className="routing-suggestion-error" role="alert">Suggestions unavailable. You can continue.</p>}
  </section>;
  if (props.scope === "student" && props.mobileDialog) return <>
    <button ref={triggerRef} type="button" className="submit-assistant-trigger submit-category-trigger" aria-label="Open category suggestion" title="Open category suggestion" onClick={() => dialogRef.current?.showModal()}><Tags size={19} aria-hidden="true" /></button>
    <dialog ref={dialogRef} className="submit-assistant-dialog submit-category-dialog" aria-label="Category suggestion" onClose={() => triggerRef.current?.focus()}>
      <button type="button" className="submit-assistant-close" aria-label="Close category suggestion" onClick={() => dialogRef.current?.close()}>×</button>
      {panel}
    </dialog>
  </>;
  return panel;
}
