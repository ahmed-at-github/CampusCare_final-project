import {
  publicComplaintsResponseSchema,
  publicVisibilityRemovedResponseSchema,
  type PublicComplaintQuery,
} from "@cmp3/shared";
import { getCsrfToken } from "./auth";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "";
type ApiEnvelope<T> = { data?: T; error?: { message?: string } };

async function request<T>(url: string, init: RequestInit = {}, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${url}`, {
    ...init,
    signal,
    credentials: "include",
    headers: { ...(init.body ? { "Content-Type": "application/json" } : {}), ...init.headers },
  });
  const payload = await response.json() as ApiEnvelope<T>;
  if (!response.ok || payload.data === undefined) throw new Error(payload.error?.message ?? "The request could not be completed");
  return payload.data;
}

export async function getPublicComplaints(filters: PublicComplaintQuery, signal?: AbortSignal) {
  const query = new URLSearchParams();
  if (filters.category) query.set("category", filters.category);
  if (filters.status) query.set("status", filters.status);
  if (filters.component) query.set("component", filters.component);
  const suffix = query.size ? `?${query.toString()}` : "";
  return publicComplaintsResponseSchema.parse(await request<unknown>(`/api/public/complaints${suffix}`, {}, signal));
}

export async function removePublicVisibility(complaintId: string) {
  const csrfToken = await getCsrfToken();
  const data = await request<unknown>(`/api/v1/complaints/${encodeURIComponent(complaintId)}/public-visibility`, {
    method: "POST",
    headers: { "X-CSRF-Token": csrfToken },
    body: JSON.stringify({}),
  });
  return publicVisibilityRemovedResponseSchema.parse(data);
}
