import { describe, expect, it } from "vitest";
import { complaintRatingFormSchema, complaintRatingRequestSchema, complaintRatingEntrySchema, complaintRatingSummarySchema, complaintRatingsResponseSchema } from "./ratings.js";
import { RATING_FEEDBACK_LIMIT } from "./rules.js";

describe("complaint rating input", () => {
  it("accepts every whole score and optional feedback", () => {
    for (const rating of [1, 2, 3, 4, 5]) expect(complaintRatingRequestSchema.parse({ rating })).toEqual({ rating });
    expect(complaintRatingRequestSchema.parse({ rating: 3, feedback: "  Clear updates.  " }).feedback).toBe("Clear updates.");
    expect(complaintRatingRequestSchema.parse({ rating: 3, feedback: " \n " }).feedback).toBe("");
  });
  it("rejects absent, fractional, nonnumeric and out-of-range scores", () => {
    for (const rating of [undefined, null, 0, 6, 2.5, "4", NaN, Infinity]) expect(complaintRatingRequestSchema.safeParse({ rating }).success).toBe(false);
  });
  it("limits feedback and rejects unsupported characters", () => {
    expect(complaintRatingRequestSchema.safeParse({ rating: 4, feedback: "x".repeat(RATING_FEEDBACK_LIMIT) }).success).toBe(true);
    for (const feedback of ["x".repeat(RATING_FEEDBACK_LIMIT + 1), "text\u0000text"]) expect(complaintRatingRequestSchema.safeParse({ rating: 4, feedback }).success).toBe(false);
  });
  it("rejects caller-supplied participant, author and permission fields", () => {
    for (const extra of [{ participantId: "another-participant" }, { userId: "another-user" }, { canEdit: true }, { ratedAt: "2026-12-14T00:00:00Z" }]) expect(complaintRatingRequestSchema.safeParse({ rating: 4, ...extra }).success).toBe(false);
  });
  it("converts native radio values to the same strict numeric request", () => {
    expect(complaintRatingFormSchema.parse({ rating: "5", feedback: "  Thank you. " })).toEqual({ rating: 5, feedback: "Thank you." });
    for (const rating of ["", "0", "6", "2.5", "invalid"]) expect(complaintRatingFormSchema.safeParse({ rating, feedback: "" }).success).toBe(false);
  });
  it("keeps public aggregates numeric and rejects feedback or identity fields", () => {
    for (const summary of [{ average: null, count: 0 }, { average: 3.5, count: 2 }]) expect(complaintRatingSummarySchema.safeParse(summary).success).toBe(true);
    for (const extra of [{ feedback: "Private" }, { userId: "private" }, { average: 6 }, { count: -1 }, { count: 0 }]) expect(complaintRatingSummarySchema.safeParse({ average: 4, count: 2, ...extra }).success).toBe(false);
    expect(complaintRatingSummarySchema.safeParse({ average: null, count: 2 }).success).toBe(false);
  });
  it("strictly allowlists individual rating responses without author identity", () => {
    const entry = { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", rating: 4, feedback: "Helpful updates", ratedAt: "2026-12-14T00:00:00.000Z", isOwn: true };
    expect(complaintRatingEntrySchema.safeParse(entry).success).toBe(true);
    for (const extra of [{ email: "private@example.test" }, { name: "Private" }, { userId: entry.id }, { actor_id: entry.id }]) expect(complaintRatingEntrySchema.safeParse({ ...entry, ...extra }).success).toBe(false);
    const response = { canEdit: true, isClosed: true, isParticipant: true, ownRating: entry, entries: [], summary: { average: 4, count: 1 }, publicOptIn: false };
    expect(complaintRatingsResponseSchema.safeParse(response).success).toBe(true);
    expect(complaintRatingsResponseSchema.safeParse({ ...response, participantIds: [entry.id] }).success).toBe(false);
  });
});
