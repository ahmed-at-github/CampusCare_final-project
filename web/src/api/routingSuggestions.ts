import { routingSuggestionDraftRequestSchema, routingSuggestionResponseSchema, routingSuggestionStatusSchema } from "@cmp3/shared";
import { getCsrfToken } from "./auth";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "";

async function request(path: string, init: RequestInit = {}, signal?: AbortSignal): Promise<unknown> {
  const response = await fetch(`${apiBaseUrl}/api/v1/routing-suggestions${path}`, {
    ...init,
    signal,
    credentials: "include",
    headers: { ...(init.body ? { "Content-Type": "application/json" } : {}), ...init.headers },
  });
  const payload = await response.json() as { data?: unknown; error?: { message?: string } };
  if (!response.ok || payload.data === undefined) throw new Error(payload.error?.message ?? "Category suggestions are unavailable");
  return payload.data;
}

export async function getRoutingSuggestionStatus(signal?: AbortSignal) {
  return routingSuggestionStatusSchema.parse(await request("/status", {}, signal));
}

export async function suggestDraft(text: string, signal?: AbortSignal) {
  const csrfToken = await getCsrfToken();
  return routingSuggestionResponseSchema.parse(await request("/draft", {
    method: "POST", headers: { "X-CSRF-Token": csrfToken },
    body: JSON.stringify(routingSuggestionDraftRequestSchema.parse({ text })),
  }, signal));
}

export async function suggestCcmCase(trackingId: string, signal?: AbortSignal) {
  const csrfToken = await getCsrfToken();
  return routingSuggestionResponseSchema.parse(await request(`/ccm/${encodeURIComponent(trackingId)}`, {
    method: "POST", headers: { "X-CSRF-Token": csrfToken }, body: JSON.stringify({}),
  }, signal));
}
