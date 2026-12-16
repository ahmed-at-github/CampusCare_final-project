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

export async function downloadAnalytics(input: AnalyticsQuery, format: "csv" | "pdf", signal?: AbortSignal): Promise<{ blob: Blob; filename: string }> {
  const query = analyticsQuerySchema.parse(input);
  const search = new URLSearchParams(query.component ? { component: query.component } : {});
  const response = await fetch(`${apiBaseUrl}/api/v1/analytics/export/${format}${search.size ? `?${search}` : ""}`, {
    credentials: "include", cache: "no-store", signal,
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { error?: { code?: string; message?: string } } | null;
    throw new ApiError(payload?.error?.message ?? "Analytics report could not be downloaded.", payload?.error?.code ?? "ANALYTICS_EXPORT_UNAVAILABLE", response.status);
  }
  const expectedType = format === "csv" ? "text/csv" : "application/pdf";
  if (!response.headers.get("Content-Type")?.toLowerCase().startsWith(expectedType)) throw new ApiError("Analytics report could not be downloaded.", "INVALID_ANALYTICS_EXPORT_RESPONSE", 502);
  const filename = response.headers.get("Content-Disposition")?.match(/filename="?(analytics-[a-zA-Z0-9._-]+\.(?:csv|pdf))"?/i)?.[1]
    ?? `analytics-report.${format}`;
  return { blob: await response.blob(), filename };
}
