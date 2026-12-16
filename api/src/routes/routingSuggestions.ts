import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { MOCK_USER_ROLE, routingSuggestionDraftRequestSchema, routingSuggestionResponseSchema, routingSuggestionStatusSchema, trackingIdSchema } from "@cmp3/shared";
import { z } from "zod";
import { config } from "../config.js";
import { requestRoutingPrediction } from "../integrations/routingModel.js";
import { requireAuthenticated } from "../middleware/auth.js";
import { requireCsrfToken } from "../middleware/csrf.js";
import { AppError } from "../middleware/errors.js";
import { getCcmSuggestionText } from "../services/routingSuggestions.js";

export const routingSuggestionsRouter = Router();
routingSuggestionsRouter.use(requireAuthenticated);

const limiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (request) => request.user?.id ?? "unauthenticated",
  handler: (_request, response) => response.status(429).json({ error: { code: "RATE_LIMITED", message: "Suggestion limit reached. Try again later." } }),
});
const ccmParamsSchema = z.object({ trackingId: trackingIdSchema }).strict();
const emptyBodySchema = z.object({}).strict();

function studentAllowed(request: Express.Request): boolean {
  return request.user?.systemRole === "user" && request.user.viewRole === MOCK_USER_ROLE.STUDENT;
}
function ccmAllowed(request: Express.Request): boolean {
  return request.user?.systemRole === "ccm";
}

routingSuggestionsRouter.get("/status", (request, response) => {
  response.setHeader("Cache-Control", "private, no-store");
  response.json({ data: routingSuggestionStatusSchema.parse({
    studentEnabled: studentAllowed(request) && config.ROUTING_SUGGESTION_STUDENT_ENABLED && Boolean(config.ROUTING_MODEL_API_URL),
    ccmEnabled: ccmAllowed(request) && config.ROUTING_SUGGESTION_CCM_ENABLED && Boolean(config.ROUTING_MODEL_API_URL),
  }) });
});

routingSuggestionsRouter.post("/draft", limiter, requireCsrfToken, async (request, response) => {
  if (!studentAllowed(request)) throw new AppError(403, "FORBIDDEN", "Only students can request draft suggestions");
  if (!config.ROUTING_SUGGESTION_STUDENT_ENABLED || !config.ROUTING_MODEL_API_URL) throw new AppError(503, "SUGGESTION_UNAVAILABLE", "Category suggestions are unavailable");
  const input = routingSuggestionDraftRequestSchema.safeParse(request.body);
  if (!input.success) throw new AppError(400, "INVALID_TEXT", "Enter complaint details to request a suggestion");
  response.setHeader("Cache-Control", "private, no-store");
  response.json({ data: routingSuggestionResponseSchema.parse(await requestRoutingPrediction(input.data.text)) });
});

routingSuggestionsRouter.post("/ccm/:trackingId", limiter, requireCsrfToken, async (request, response) => {
  if (!ccmAllowed(request)) throw new AppError(403, "FORBIDDEN", "Only CCM members can request case suggestions");
  if (!config.ROUTING_SUGGESTION_CCM_ENABLED || !config.ROUTING_MODEL_API_URL) throw new AppError(503, "SUGGESTION_UNAVAILABLE", "Category suggestions are unavailable");
  const params = ccmParamsSchema.safeParse(request.params);
  if (!params.success || !emptyBodySchema.safeParse(request.body).success) throw new AppError(400, "INVALID_REQUEST", "Invalid suggestion request");
  const text = await getCcmSuggestionText(request.user!, params.data.trackingId);
  response.setHeader("Cache-Control", "private, no-store");
  response.json({ data: routingSuggestionResponseSchema.parse(await requestRoutingPrediction(text)) });
});
