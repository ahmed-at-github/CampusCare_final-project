import { Router, type Request, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import { aiAssistRequestSchema, aiAssistResponseSchema, aiAssistStatusResponseSchema, aiSuggestionActionRequestSchema, aiSuggestionActionResponseSchema, MOCK_USER_ROLE } from "@cmp3/shared";
import { config } from "../config.js";
import { requireAuthenticated } from "../middleware/auth.js";
import { requireCsrfToken } from "../middleware/csrf.js";
import { AppError } from "../middleware/errors.js";
import { aiService } from "../services/ai.js";

export const aiRouter = Router();
aiRouter.use(requireAuthenticated);

function studentId(request: Request): string {
  if (request.user?.systemRole !== "user" || request.user.viewRole !== MOCK_USER_ROLE.STUDENT) {
    throw new AppError(403, "FORBIDDEN", "Only students can use the writing assistant");
  }
  return request.user.id;
}

function limitHandler(_request: Request, response: Response) {
  response.status(429).json({ error: { code: "RATE_LIMITED", message: "The writing assistant limit has been reached. Try again later." } });
}

const assistLimiter = rateLimit({ windowMs: 24 * 60 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, keyGenerator: (request) => request.user?.id ?? "unauthenticated", handler: limitHandler });
const actionLimiter = rateLimit({ windowMs: 24 * 60 * 60 * 1000, limit: 100, standardHeaders: true, legacyHeaders: false, keyGenerator: (request) => request.user?.id ?? "unauthenticated", handler: limitHandler });

aiRouter.get("/status", (request, response) => {
  studentId(request);
  response.json({ data: aiAssistStatusResponseSchema.parse({ enabled: config.AI_ASSIST_ENABLED }) });
});

aiRouter.post("/assist", assistLimiter, requireCsrfToken, async (request, response) => {
  const userId = studentId(request);
  if (!config.AI_ASSIST_ENABLED) throw new AppError(503, "AI_ASSIST_UNAVAILABLE", "The writing assistant is currently unavailable");
  const input = aiAssistRequestSchema.safeParse(request.body);
  if (!input.success) throw new AppError(400, "INVALID_AI_REQUEST", "Enter complaint text to get writing help");
  const result = await aiService.assist(userId, input.data.body, input.data.feature);
  response.json({ data: aiAssistResponseSchema.parse(result) });
});

aiRouter.post("/suggestion-action", actionLimiter, requireCsrfToken, async (request, response) => {
  studentId(request);
  const input = aiSuggestionActionRequestSchema.safeParse(request.body);
  if (!input.success) throw new AppError(400, "INVALID_AI_ACTION", "The writing assistant action is invalid");
  await aiService.recordSuggestionAction(input.data.feature, input.data.action);
  response.json({ data: aiSuggestionActionResponseSchema.parse({ ok: true }) });
});
