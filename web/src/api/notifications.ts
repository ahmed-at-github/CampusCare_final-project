import { notificationReadResponseSchema, notificationUnreadCountResponseSchema, notificationsResponseSchema } from "@cmp3/shared";
import { getCsrfToken } from "./auth";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "";
type ApiEnvelope<T> = { data?: T; error?: { message?: string } };

async function apiRequest<T>(path: string, init: RequestInit = {}, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${apiBaseUrl}/api/v1/notifications${path}`, {
    ...init,
    signal,
    credentials: "include",
    headers: { ...(init.body ? { "Content-Type": "application/json" } : {}), ...init.headers },
  });
  const payload = await response.json() as ApiEnvelope<T>;
  if (!response.ok || payload.data === undefined) throw new Error(payload.error?.message ?? "The request could not be completed");
  return payload.data;
}

export async function getNotifications(signal?: AbortSignal) {
  return notificationsResponseSchema.parse(await apiRequest<unknown>("", {}, signal));
}

export async function getUnreadNotificationCount(signal?: AbortSignal) {
  return notificationUnreadCountResponseSchema.parse(await apiRequest<unknown>("/unread-count", {}, signal));
}

export async function markNotificationRead(id: string) {
  const csrfToken = await getCsrfToken();
  const result = await apiRequest<unknown>(`/${encodeURIComponent(id)}/read`, { method: "PATCH", headers: { "X-CSRF-Token": csrfToken } });
  return notificationReadResponseSchema.parse(result);
}

export async function markAllNotificationsRead() {
  const csrfToken = await getCsrfToken();
  const result = await apiRequest<unknown>("/read-all", { method: "POST", headers: { "X-CSRF-Token": csrfToken }, body: JSON.stringify({}) });
  return notificationReadResponseSchema.parse(result);
}
