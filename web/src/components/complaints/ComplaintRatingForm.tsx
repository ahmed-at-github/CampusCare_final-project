import { useId, type ReactElement } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { RATING_FEEDBACK_LIMIT, RATING_RANGE, complaintRatingFormSchema, type ComplaintRatingFormInput, type ComplaintRatingRequest } from "@cmp3/shared";
import { Star } from "lucide-react";
import { Button } from "../ui/button";
import { ApiError } from "../../api/auth";

type Props = {
  initialRating: ComplaintRatingRequest | null;
  onSave: (input: ComplaintRatingRequest) => Promise<void>;
  onCancel?: () => void;
};

export function ComplaintRatingForm({ initialRating, onSave, onCancel }: Props): ReactElement {
  const id = useId();
  const { register, handleSubmit, watch, setError, formState: { errors, isSubmitting } } = useForm<ComplaintRatingFormInput, unknown, ComplaintRatingRequest>({
    resolver: zodResolver(complaintRatingFormSchema),
    defaultValues: { rating: initialRating ? String(initialRating.rating) : "", feedback: initialRating?.feedback ?? "" },
  });
  const selected = watch("rating");
  const feedback = watch("feedback") ?? "";
  const ratingField = register("rating");

  async function submit(input: ComplaintRatingRequest): Promise<void> {
    try {
      await onSave(input);
    } catch (error) {
      setError("root", { message: error instanceof ApiError && error.status < 500
        ? `${error.message} Your changes are still here.`
        : "Your rating couldn’t be saved. Your changes are still here. Please try again." });
    }
  }

  return <form className="rating-form" noValidate onSubmit={handleSubmit(submit)} aria-busy={isSubmitting}>
    <fieldset className="rating-score-field" disabled={isSubmitting} aria-describedby={`${id}-score-help${errors.rating ? ` ${id}-score-error` : ""}`} aria-invalid={Boolean(errors.rating)}>
      <legend>Your score <span>(required)</span></legend>
      <p id={`${id}-score-help`}>How satisfied are you with the outcome?</p>
      <div className="rating-options">
        {Array.from({ length: RATING_RANGE.max - RATING_RANGE.min + 1 }, (_, index) => index + RATING_RANGE.min).map((score) => <label className="rating-option" key={score}>
          <input type="radio" value={String(score)} {...ratingField} required aria-label={`${score} out of ${RATING_RANGE.max}`} aria-invalid={Boolean(errors.rating)} aria-describedby={`${id}-score-help${errors.rating ? ` ${id}-score-error` : ""}`} autoFocus={Boolean(initialRating) && score === initialRating?.rating} />
          <span className="rating-option-surface"><Star size={19} aria-hidden="true" fill={Number(selected) >= score ? "currentColor" : "none"} /><span>{score}</span></span>
        </label>)}
      </div>
      <div className="rating-scale-labels" aria-hidden="true"><span>Very dissatisfied</span><span>Very satisfied</span></div>
      {errors.rating && <p className="rating-error" id={`${id}-score-error`} role="alert">{errors.rating.message}</p>}
    </fieldset>
    <div className="rating-feedback-field">
      <label htmlFor={`${id}-feedback`}>Written feedback <span>(optional)</span></label>
      <textarea id={`${id}-feedback`} {...register("feedback")} rows={4} maxLength={RATING_FEEDBACK_LIMIT} readOnly={isSubmitting} placeholder="What went well? What could have been better?" aria-invalid={Boolean(errors.feedback)} aria-describedby={`${id}-privacy ${id}-count${errors.feedback ? ` ${id}-feedback-error` : ""}`} />
      <div className="rating-feedback-help"><p id={`${id}-privacy`}>Only you, the current Owner, and currently assigned resolvers can read your written feedback. Your identity follows the case’s existing privacy rules.</p><span id={`${id}-count`}>{feedback.length.toLocaleString()} / {RATING_FEEDBACK_LIMIT.toLocaleString()}</span></div>
      {errors.feedback && <p className="rating-error" id={`${id}-feedback-error`} role="alert">{errors.feedback.message}</p>}
    </div>
    {errors.root && <p className="rating-error" role="alert">{errors.root.message}</p>}
    <div className="rating-form-footer">
      <p role="status">{isSubmitting ? "Saving your rating…" : "You can edit your rating while this case is closed."}</p>
      <div>{onCancel && <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>Cancel</Button>}<Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Saving…" : initialRating ? "Save changes" : "Save rating"}</Button></div>
    </div>
  </form>;
}
