import { useRef, useState, type ReactElement } from "react";
import { Check, LockKeyhole } from "lucide-react";
import { RATING_RANGE, type ComplaintRatingRequest, type ComplaintRatingEntry } from "@cmp3/shared";
import { Button } from "../ui/button";
import { ComplaintRatingForm } from "./ComplaintRatingForm";
import { PublicRatingSummary, type RatingSummary } from "./PublicRatingSummary";

export type RatingEntry = ComplaintRatingEntry;
type Props = {
  canEdit: boolean;
  isClosed: boolean;
  isParticipant: boolean;
  ownRating: RatingEntry | null;
  entries: RatingEntry[];
  summary: RatingSummary;
  publicOptIn: boolean;
  onSave: (input: ComplaintRatingRequest) => Promise<void>;
  state?: "ready" | "loading" | "error";
  onRetry?: () => void;
  isSaving?: boolean;
};

export function ComplaintRatingPanel({ canEdit, isClosed, isParticipant, ownRating, entries, summary, publicOptIn, onSave, state = "ready", onRetry, isSaving = false }: Props): ReactElement {
  const [editing, setEditing] = useState(false);
  const [savedMessage, setSavedMessage] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const editRef = useRef<HTMLButtonElement>(null);

  async function save(input: ComplaintRatingRequest): Promise<void> {
    await onSave(input);
    setEditing(false);
    setSavedMessage("Your rating has been saved.");
    headingRef.current?.focus();
  }

  function cancel(): void {
    setEditing(false);
    requestAnimationFrame(() => editRef.current?.focus());
  }

  return <section className="panel rating-panel" aria-labelledby="case-rating-title">
    <div className="panel-heading rating-panel-heading"><div><h2 id="case-rating-title" ref={headingRef} tabIndex={-1}>Ratings and feedback</h2><p>Participant feedback on the case outcome.</p></div><PublicRatingSummary {...summary} /></div>
    {state === "loading" ? <p className="rating-empty" role="status">Loading ratings…</p>
      : state === "error" ? <div className="rating-empty" role="alert"><p>Ratings couldn’t be loaded.</p>{onRetry && <Button variant="secondary" onClick={onRetry}>Try again</Button>}</div>
        : <>
          <p className="rating-public-note"><LockKeyhole size={15} aria-hidden="true" /><span>{publicOptIn ? "The public dashboard shows the average score and number of ratings. Written feedback and identities stay private." : "This complaint is private. Its score and written feedback do not appear on the public dashboard."}</span></p>
          {!isClosed && <p className="rating-closed-note">Ratings can be submitted or edited once this case is closed.</p>}
          {canEdit && (!ownRating || editing) ? <ComplaintRatingForm initialRating={ownRating ? { rating: ownRating.rating, feedback: ownRating.feedback ?? "" } : null} onSave={save} onCancel={ownRating ? cancel : undefined} />
            : ownRating && <div className="rating-own-entry"><div className="rating-entry-heading"><strong>Your rating · {ownRating.rating} / {RATING_RANGE.max}</strong>{canEdit && <button type="button" className="secondary-button" ref={editRef} disabled={isSaving} onClick={() => { setEditing(true); setSavedMessage(""); }}>Edit rating</button>}</div>{ownRating.feedback ? <p className="rating-feedback-text">{ownRating.feedback}</p> : <p className="rating-no-feedback">No written feedback added.</p>}<p className="rating-entry-date">Last saved {ownRating.ratedAt ? new Date(ownRating.ratedAt).toLocaleString() : "Not recorded"}</p></div>}
          {entries.length > 0 && <div className="rating-reviews"><h3>Participant ratings</h3><p className="rating-review-note">Shown to the current Owner and currently assigned resolvers. Participant identities are omitted here.</p><ul>{entries.map((entry) => <li key={entry.id}><div className="rating-entry-heading"><strong>{entry.isOwn ? "Your rating" : "Participant rating"}</strong><span>{entry.rating} / {RATING_RANGE.max}</span></div>{entry.feedback ? <p className="rating-feedback-text">{entry.feedback}</p> : <p className="rating-no-feedback">No written feedback added.</p>}<p className="rating-entry-date">Last saved {entry.ratedAt ? new Date(entry.ratedAt).toLocaleString() : "Not recorded"}</p></li>)}</ul></div>}
          {!isParticipant && entries.length === 0 && <p className="rating-empty">No participant feedback to show.</p>}
        </>}
    <div className="rating-save-status" role="status">{savedMessage && <><Check size={16} aria-hidden="true" />{savedMessage}</>}</div>
  </section>;
}
