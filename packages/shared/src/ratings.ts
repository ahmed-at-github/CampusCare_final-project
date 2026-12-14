import { z } from "zod";
import { RATING_FEEDBACK_LIMIT, RATING_RANGE } from "./rules.js";

const ratingScoreSchema = z.number().int("Choose a whole-number score.")
  .min(RATING_RANGE.min, "Choose a score from 1 to 5.")
  .max(RATING_RANGE.max, "Choose a score from 1 to 5.");
const ratingFeedbackSchema = z.string().trim()
  .max(RATING_FEEDBACK_LIMIT, "Use 2,000 characters or fewer.")
  .refine((value) => !value.includes("\u0000"), "Remove unsupported characters from your feedback.");

export const complaintRatingRequestSchema = z.object({
  rating: ratingScoreSchema,
  feedback: ratingFeedbackSchema.optional(),
}).strict();

// Native radios supply strings; submit handlers receive the same numeric request shape.
export const complaintRatingFormSchema = complaintRatingRequestSchema.extend({
  rating: z.string().transform(Number).pipe(ratingScoreSchema),
});

export type ComplaintRatingRequest = z.infer<typeof complaintRatingRequestSchema>;
export type ComplaintRatingFormInput = z.input<typeof complaintRatingFormSchema>;

export const complaintRatingSummarySchema = z.object({
  average: z.number().min(RATING_RANGE.min).max(RATING_RANGE.max).nullable(),
  count: z.number().int().nonnegative(),
}).strict().refine((value) => (value.count === 0) === (value.average === null), "Empty rating summaries must have no average.");

export const complaintRatingEntrySchema = z.object({
  id: z.string().uuid(),
  rating: ratingScoreSchema,
  feedback: ratingFeedbackSchema.nullable(),
  ratedAt: z.string().datetime().nullable(),
  isOwn: z.boolean(),
}).strict();

export const complaintRatingsResponseSchema = z.object({
  canEdit: z.boolean(),
  isClosed: z.boolean(),
  isParticipant: z.boolean(),
  ownRating: complaintRatingEntrySchema.nullable(),
  entries: z.array(complaintRatingEntrySchema),
  summary: complaintRatingSummarySchema,
  publicOptIn: z.boolean(),
}).strict();

export type ComplaintRatingSummary = z.infer<typeof complaintRatingSummarySchema>;
export type ComplaintRatingEntry = z.infer<typeof complaintRatingEntrySchema>;
export type ComplaintRatingsResponse = z.infer<typeof complaintRatingsResponseSchema>;
