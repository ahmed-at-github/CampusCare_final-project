import { Router } from "express";
import { analyticsQuerySchema, analyticsResponseSchema } from "@cmp3/shared";
import { requireAuthenticated } from "../middleware/auth.js";
import { AppError } from "../middleware/errors.js";
import { getAnalytics } from "../services/analyticsReads.js";

export const analyticsRouter = Router();
analyticsRouter.use(requireAuthenticated);
analyticsRouter.use((_request, response, next) => {
  response.setHeader("Cache-Control", "private, no-store");
  next();
});
analyticsRouter.get("/", async (request, response) => {
  const query = analyticsQuerySchema.safeParse(request.query);
  if (!query.success) throw new AppError(400, "INVALID_ANALYTICS_FILTER", "Choose a valid analytics component filter.");
  const data = analyticsResponseSchema.parse(await getAnalytics(request.user!.id, query.data));
  response.json({ data });
});
