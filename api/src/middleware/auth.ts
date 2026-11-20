import type { RequestHandler } from "express";
import type { SystemRole } from "@cmp3/shared";
import { SESSION_COOKIE_NAME } from "../auth/session.js";
import { config } from "../config.js";
import { AppError } from "./errors.js";

function endExpiredSession(request: Parameters<RequestHandler>[0], response: Parameters<RequestHandler>[1], next: Parameters<RequestHandler>[2]) {
  request.logout((logoutError) => {
    if (logoutError) return next(logoutError);
    request.session.destroy((destroyError) => {
      if (destroyError) return next(destroyError);
      response.clearCookie(SESSION_COOKIE_NAME, {
        httpOnly: true,
        secure: config.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
      });
      response.status(401).json({ error: { code: "UNAUTHENTICATED", message: "Authentication required", requestId: request.requestId } });
    });
  });
}

export const requireAuthenticated: RequestHandler = (request, response, next) => {
  if (!request.isAuthenticated() || !request.user) {
    next(new AppError(401, "UNAUTHENTICATED", "Authentication required"));
    return;
  }

  const absoluteExpiresAt = request.session.absoluteExpiresAt;
  if (typeof absoluteExpiresAt !== "number" || Date.now() >= absoluteExpiresAt) {
    endExpiredSession(request, response, next);
    return;
  }

  next();
};

export function requireSystemRole(...roles: SystemRole[]): RequestHandler {
  return (request, _response, next) => {
    if (!request.user || !roles.includes(request.user.systemRole)) {
      next(new AppError(403, "FORBIDDEN", "You do not have access to this resource"));
      return;
    }
    next();
  };
}
