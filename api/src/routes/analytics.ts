import { Router } from "express";
import { analyticsQuerySchema, analyticsResponseSchema } from "@cmp3/shared";
import { requireAuthenticated } from "../middleware/auth.js";
import { AppError } from "../middleware/errors.js";
import { getAnalytics } from "../services/analyticsReads.js";
import { analyticsExportFilename, renderAnalyticsCsv } from "../services/analyticsExports.js";
import { renderAnalyticsPdf } from "../services/analyticsPdf.js";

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

analyticsRouter.get("/export/:format", async (request, response) => {
  const format = request.params.format;
  if (format !== "csv" && format !== "pdf") throw new AppError(400, "INVALID_ANALYTICS_EXPORT", "Choose CSV or PDF for the analytics export.");
  const query = analyticsQuerySchema.safeParse(request.query);
  if (!query.success) throw new AppError(400, "INVALID_ANALYTICS_FILTER", "Choose a valid analytics component filter.");
  const data = analyticsResponseSchema.parse(await getAnalytics(request.user!.id, query.data));
  const body = format === "csv" ? renderAnalyticsCsv(data, query.data.component) : await renderAnalyticsPdf(data, query.data.component);
  response.attachment(analyticsExportFilename(data, format));
  response.type(format === "csv" ? "text/csv; charset=utf-8" : "application/pdf");
  response.send(body);
});
