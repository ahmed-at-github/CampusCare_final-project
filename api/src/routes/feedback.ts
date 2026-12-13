import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { feedbackRequestSchema, feedbackResponseSchema } from "@cmp3/shared";
import { requireAuthenticated } from "../middleware/auth.js";
import { requireCsrfToken } from "../middleware/csrf.js";
import { AppError } from "../middleware/errors.js";
import { submitFeedback } from "../services/feedback.js";

export const feedbackRouter = Router();
feedbackRouter.use(requireAuthenticated);
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false,
  keyGenerator: (request) => request.user!.id,
  handler: (request, response) => response.status(429).json({ error: { code: "RATE_LIMITED", message: "You have sent several feedback requests. Please try again later.", requestId: request.requestId } }),
});

feedbackRouter.post("/", requireCsrfToken, limiter, async (request, response) => {
  const input = feedbackRequestSchema.safeParse(request.body);
  if (!input.success) throw new AppError(400, "INVALID_FEEDBACK", "Check the feedback category, comment, and page.");
  const data = feedbackResponseSchema.parse(await submitFeedback(request.user!.id, input.data));
  response.status(201).json({ data });
});
