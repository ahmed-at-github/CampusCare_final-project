import { authUserSchema, loginRequestSchema, type AuthUser } from "@cmp3/shared";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4000";

type ApiFailure = { error?: { code?: string; message?: string } };

export class ApiError extends Error {
  constructor(message: string, readonly code: string, readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${apiBaseUrl}/api/v1${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
  });

  const payload = await response.json() as { data?: T } & ApiFailure;
  if (!response.ok || payload.data === undefined) {
    throw new ApiError(
      payload.error?.message ?? "The request could not be completed",
      payload.error?.code ?? "REQUEST_FAILED",
      response.status,
    );
  }
  return payload.data;
}

export async function getCsrfToken(): Promise<string> {
  const result = await request<{ csrfToken: string }>("/auth/csrf");
  return result.csrfToken;
}

export async function login(email: string, password: string, csrfToken: string): Promise<AuthUser> {
  const input = loginRequestSchema.parse({ email, password });
  const user = await request<unknown>("/auth/login", {
    method: "POST",
    headers: { "X-CSRF-Token": csrfToken },
    body: JSON.stringify(input),
  });
  return authUserSchema.parse(user);
}

export async function getCurrentUser(): Promise<AuthUser> {
  const user = await request<unknown>("/auth/me");
  return authUserSchema.parse(user);
}

export async function logout(csrfToken: string): Promise<void> {
  await request<{ ok: true }>("/auth/logout", {
    method: "POST",
    headers: { "X-CSRF-Token": csrfToken },
    body: JSON.stringify({}),
  });
}
