import { MessageSquarePlus, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactElement } from "react";
import { useLocation } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FEEDBACK_CATEGORIES, FEEDBACK_CATEGORY_LABELS, FEEDBACK_COMMENT_LIMIT, feedbackRequestSchema, type FeedbackRequest } from "@cmp3/shared";
import { Button } from "../ui/button";
import { useSendFeedback } from "../../hooks/feedback";
import { ApiError } from "../../api/auth";
import { useToast } from "./ToastProvider";

type FeedbackDialogProps = {
  pagePath: string;
  userEmail: string;
  onClose: () => void;
};

function FeedbackDialog({ pagePath, userEmail, onClose }: FeedbackDialogProps): ReactElement {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const sending = useRef(false);
  const lastAttempt = useRef<{ signature: string; submissionId: string } | null>(null);
  const [submissionId] = useState(() => crypto.randomUUID());
  const feedback = useSendFeedback();
  const { showToast } = useToast();
  const { register, handleSubmit, watch, setFocus, formState: { errors, isSubmitting } } = useForm<FeedbackRequest>({
    resolver: zodResolver(feedbackRequestSchema),
    defaultValues: { submissionId, category: "bug", comment: "", pagePath },
  });
  const comment = watch("comment");
  const pending = isSubmitting || feedback.isPending;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    setFocus("category");
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [setFocus]);

  async function submit(input: FeedbackRequest): Promise<void> {
    if (sending.current) return;
    sending.current = true;
    const signature = JSON.stringify([input.category, input.comment, pagePath]);
    if (lastAttempt.current?.signature !== signature) lastAttempt.current = { signature, submissionId: crypto.randomUUID() };
    try {
      await feedback.mutateAsync({ ...input, pagePath, submissionId: lastAttempt.current.submissionId });
      showToast({ kind: "success", message: "Feedback sent. Thank you for helping improve CampusCare." });
      onClose();
    } catch {
      // The mutation renders a safe error below and retains the form for an idempotent retry.
    } finally {
      sending.current = false;
    }
  }

  function close(): void { if (!sending.current) onClose(); }

  return <dialog ref={dialogRef} className="beta-feedback-dialog" aria-labelledby="beta-feedback-title" aria-describedby="beta-feedback-description" onClose={() => {
    // Strict Mode cleanup can queue a close event before the dialog reopens.
    if (!dialogRef.current?.open) close();
  }} onCancel={(event) => { if (sending.current) event.preventDefault(); }}>
    <form onSubmit={handleSubmit(submit)} noValidate className="beta-feedback-form" aria-busy={pending}>
      <div className="beta-feedback-heading">
        <div><span className="beta-feedback-eyebrow">HELP IMPROVE CAMPUSCARE</span><h2 id="beta-feedback-title">Beta feedback</h2></div>
        <Button variant="ghost" aria-label="Close feedback" onClick={close} disabled={pending}><X size={18} aria-hidden="true" /></Button>
      </div>
      <p id="beta-feedback-description" className="beta-feedback-description">Found a problem or have an idea? Tell the development team.</p>
      <a className="text-link" href="https://github.com/ahmed-at-github/CampusCare_final-project/issues" target="_blank" rel="noopener noreferrer">View GitHub issues (opens in new tab)</a>
      <input type="hidden" {...register("submissionId")} />
      <input type="hidden" {...register("pagePath")} />
      <div className="beta-feedback-field">
        <label htmlFor="beta-feedback-category">Category</label>
        <select id="beta-feedback-category" {...register("category")} disabled={pending} aria-invalid={Boolean(errors.category)} aria-describedby={errors.category ? "beta-feedback-category-error" : undefined}>{FEEDBACK_CATEGORIES.map((category) => <option key={category} value={category}>{FEEDBACK_CATEGORY_LABELS[category]}</option>)}</select>
        {errors.category && <p id="beta-feedback-category-error" className="beta-feedback-error" role="alert">{errors.category.message}</p>}
      </div>
      <div className="beta-feedback-field">
        <label htmlFor="beta-feedback-comment">Comment <span>(required)</span></label>
        <textarea id="beta-feedback-comment" {...register("comment")} required maxLength={FEEDBACK_COMMENT_LIMIT} rows={5} readOnly={pending} aria-invalid={Boolean(errors.comment)} aria-describedby={`beta-feedback-hint beta-feedback-count${errors.comment ? " beta-feedback-comment-error" : ""}`} placeholder="What happened? What would you like to see improved?" />
        <div className="beta-feedback-comment-help"><p id="beta-feedback-hint">For bugs, include the steps you took and what you expected.</p><span id="beta-feedback-count">{comment.length.toLocaleString()} / {FEEDBACK_COMMENT_LIMIT.toLocaleString()}</span></div>
        {errors.comment && <p id="beta-feedback-comment-error" className="beta-feedback-error" role="alert">{errors.comment.message}</p>}
      </div>
      <dl className="beta-feedback-context"><div><dt>Page</dt><dd>{pagePath}</dd></div><div><dt>Signed in as</dt><dd>{userEmail}</dd></div></dl>
      <p className="beta-feedback-privacy">Your email and this page path will be included with your feedback, even on an anonymous complaint page. Avoid including complaint details, passwords, or other sensitive information.</p>
      {feedback.isError && <p className="beta-feedback-error" role="alert">{feedback.error instanceof ApiError ? feedback.error.message : "Feedback could not be saved. Your comment is still here. Please try again."}</p>}
      {pending && <p className="beta-feedback-result" role="status">Sending your feedback…</p>}
      <div className="beta-feedback-footer"><Button variant="secondary" onClick={close} disabled={pending}>Cancel</Button><Button type="submit" disabled={pending}>{pending ? "Sending…" : "Send feedback"}</Button></div>
    </form>
  </dialog>;
}

export function BetaFeedback({ userEmail }: { userEmail: string }): ReactElement {
  const location = useLocation();
  const [pagePath, setPagePath] = useState<string | null>(null);

  return <>
    <Button variant="secondary" className="beta-feedback-trigger" aria-haspopup="dialog" onClick={() => setPagePath(location.pathname)}><MessageSquarePlus size={16} aria-hidden="true" /><span>Beta feedback</span></Button>
    {pagePath !== null && <FeedbackDialog pagePath={pagePath} userEmail={userEmail} onClose={() => setPagePath(null)} />}
  </>;
}
