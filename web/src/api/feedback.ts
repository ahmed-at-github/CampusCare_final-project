import { feedbackRequestSchema, feedbackResponseSchema, type FeedbackRequest, type FeedbackResponse } from "@cmp3/shared";
import { ApiError, getCsrfToken } from "./auth";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "";

export async function sendFeedback(input: FeedbackRequest): Promise<FeedbackResponse> {
  const body = feedbackRequestSchema.parse(input);
  const csrfToken = await getCsrfToken();
  const response = await fetch(`${apiBaseUrl}/api/v1/feedback`, {
    method: "POST", credentials: "include", signal: AbortSignal.timeout(15_000),
    headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
    body: JSON.stringify(body),
  });
  const payload: { data?: unknown; error?: { message?: string; code?: string } } = await response.json();
  if (!response.ok || payload.data === undefined) {
    throw new ApiError(payload.error?.message ?? "Feedback could not be saved. Please try again.", payload.error?.code ?? "FEEDBACK_FAILED", response.status);
  }
  return feedbackResponseSchema.parse(payload.data);
}
