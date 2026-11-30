import {
  aiAssistRequestSchema,
  aiAssistResponseSchema,
  aiAssistStatusResponseSchema,
  aiSuggestionActionRequestSchema,
  aiSuggestionActionResponseSchema,
  type AiAssistResponse,
} from "@cmp3/shared";
import { getCsrfToken } from "./auth";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "";
type Envelope<T> = { data?: T; error?: { message?: string } };

async function request<T>(path: string, init: RequestInit = {}) {
  const response = await fetch(`${apiBaseUrl}/api/v1/ai${path}`, {
    ...init,
    credentials: "include",
    headers: { ...(init.body ? { "Content-Type": "application/json" } : {}), ...init.headers },
  });
  const payload = await response.json() as Envelope<T>;
  if (!response.ok || payload.data === undefined) throw new Error(payload.error?.message ?? "The writing assistant is unavailable");
  return payload.data;
}

export async function getAiAssistStatus() {
  return aiAssistStatusResponseSchema.parse(await request<unknown>("/status"));
}

export async function requestAiAssistance(body: string, feature: "rewrite" | "missing_info" | "anonymity_warning"): Promise<AiAssistResponse> {
  const csrfToken = await getCsrfToken();
  const input = aiAssistRequestSchema.parse({ body, feature });
  const response = await request<unknown>("/assist", { method: "POST", headers: { "X-CSRF-Token": csrfToken }, body: JSON.stringify(input) });
  return aiAssistResponseSchema.parse(response);
}

export async function recordAiSuggestionAction(feature: "rewrite" | "missing_info" | "anonymity_warning", action: "accepted" | "edited" | "dismissed"): Promise<void> {
  const csrfToken = await getCsrfToken();
  const input = aiSuggestionActionRequestSchema.parse({ feature, action });
  const response = await request<unknown>("/suggestion-action", { method: "POST", headers: { "X-CSRF-Token": csrfToken }, body: JSON.stringify(input) });
  aiSuggestionActionResponseSchema.parse(response);
}
