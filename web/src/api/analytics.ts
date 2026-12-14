import { analyticsQuerySchema, analyticsResponseSchema, type AnalyticsQuery, type AnalyticsView } from "@cmp3/shared";
import { ApiError } from "./auth";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "";

export async function getAnalytics(input: AnalyticsQuery, signal?: AbortSignal): Promise<AnalyticsView> {
  const query = analyticsQuerySchema.parse(input);
  const search = new URLSearchParams(query.component ? { component: query.component } : {});
  const response = await fetch(`${apiBaseUrl}/api/v1/analytics${search.size ? `?${search}` : ""}`, {
    credentials: "include", cache: "no-store", signal,
  });
  const payload = await response.json() as { data?: unknown; error?: { code?: string; message?: string } };
  if (!response.ok || payload.data === undefined) throw new ApiError(payload.error?.message ?? "Analytics could not be loaded.", payload.error?.code ?? "ANALYTICS_UNAVAILABLE", response.status);
  return analyticsResponseSchema.parse(payload.data);
}
