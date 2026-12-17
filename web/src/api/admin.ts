import { adminSnapshotResponseSchema, publicDashboardSettingSchema, type AdminSnapshot, type PublicDashboardSetting } from "@cmp3/shared";
import { getCsrfToken } from "./auth";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "";

async function request<T>(path: string, init: RequestInit, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${apiBaseUrl}/api/v1/admin${path}`, { ...init, signal, credentials: "include", headers: { ...(init.body ? { "Content-Type": "application/json" } : {}), ...init.headers } });
  const payload = await response.json() as { data?: T; error?: { message?: string } };
  if (!response.ok || payload.data === undefined) throw new Error(payload.error?.message ?? "The action could not be completed");
  return payload.data;
}

export async function getAdminSnapshot(signal?: AbortSignal): Promise<AdminSnapshot> { return adminSnapshotResponseSchema.parse(await request<unknown>("/snapshot", {}, signal)); }
export async function getPublicDashboardSetting(signal?: AbortSignal): Promise<PublicDashboardSetting> {
  return publicDashboardSettingSchema.parse(await request<unknown>("/public-dashboard-setting", {}, signal));
}
export async function savePublicDashboardSetting(setting: PublicDashboardSetting): Promise<PublicDashboardSetting> {
  const csrfToken = await getCsrfToken();
  return publicDashboardSettingSchema.parse(await request<unknown>("/public-dashboard-setting", {
    method: "PATCH",
    headers: { "X-CSRF-Token": csrfToken },
    body: JSON.stringify(setting),
  }));
}
export async function sendAdminAction(method: "POST" | "PATCH" | "DELETE", path: string, body?: unknown): Promise<unknown> {
  const csrfToken = await getCsrfToken();
  return request<unknown>(path, { method, headers: { "X-CSRF-Token": csrfToken }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
}
