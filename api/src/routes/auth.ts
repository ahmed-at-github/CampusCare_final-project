import { randomBytes } from "node:crypto";
import { Router, type Request, type Response, type NextFunction } from "express";
import { rateLimit } from "express-rate-limit";
import { authUserSchema, loginRequestSchema, studentRegistrationRequestSchema, studentRegistrationResponseSchema, type AuthUser } from "@cmp3/shared";
import { passport } from "../auth/passport.js";
import { ABSOLUTE_SESSION_MS, SESSION_COOKIE_NAME } from "../auth/session.js";
import { config } from "../config.js";
import { requireAuthenticated } from "../middleware/auth.js";
import { requireCsrfToken } from "../middleware/csrf.js";
import { AppError } from "../middleware/errors.js";
import { registerStudentAccount } from "../services/users.js";
import type { SessionUser } from "../types/auth.js";

const router = Router();

function rateLimitHandler(request: Request, response: Response) {
  response.status(429).json({
    error: {
      code: "RATE_LIMITED",
      message: "Too many sign-in attempts. Try again later.",
      requestId: request.requestId,
    },
  });
}

const loginIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler,
});

const loginAccountLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (request) => typeof request.body?.email !== "string",
  keyGenerator: (request) => request.body.email.trim().toLowerCase(),
  handler: rateLimitHandler,
});

function registrationRateLimitHandler(request: Request, response: Response) {
  response.status(429).json({
    error: {
      code: "RATE_LIMITED",
      message: "Too many sign-up attempts. Try again later.",
      requestId: request.requestId,
    },
  });
}

const registrationIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: registrationRateLimitHandler,
});

const registrationEmailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (request) => typeof request.body?.email !== "string",
  keyGenerator: (request) => request.body.email.trim().toLowerCase(),
  handler: registrationRateLimitHandler,
});

function parseLoginBody(request: Request, _response: Response, next: NextFunction) {
  const result = loginRequestSchema.safeParse(request.body);
  if (!result.success) {
    next(new AppError(400, "INVALID_REQUEST", "Enter a valid university email and password"));
    return;
  }
  request.body = result.data;
  next();
}

function parseStudentRegistrationBody(request: Request, _response: Response, next: NextFunction) {
  const result = studentRegistrationRequestSchema.safeParse(request.body);
  if (!result.success) {
    next(new AppError(400, "INVALID_REGISTRATION", result.error.issues[0]?.message ?? "Enter a valid student name, email, and password"));
    return;
  }
  request.body = result.data;
  next();
}

function serializePublicUser(user: SessionUser | undefined): AuthUser {
  if (!user) throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
  return authUserSchema.parse({
    id: user.id,
    email: user.email,
    name: user.name,
    systemRole: user.systemRole,
    viewRole: user.viewRole,
    componentNames: user.componentNames,
    department: user.department,
    faculty: user.faculty,
  });
}

router.get("/csrf", (request, response) => {
  request.session.csrfToken ??= randomBytes(32).toString("base64url");
  response.json({ data: { csrfToken: request.session.csrfToken } });
});

router.post("/register", registrationIpLimiter, registrationEmailLimiter, parseStudentRegistrationBody, requireCsrfToken, async (request, response, next) => {
  try {
    await registerStudentAccount(request.body);
    response.json({ data: studentRegistrationResponseSchema.parse({ ok: true }) });
  } catch (error) {
    next(error);
  }
});

router.post("/login", loginIpLimiter, loginAccountLimiter, parseLoginBody, requireCsrfToken, (request, response, next) => {
  passport.authenticate("local", (error: Error | null, user: SessionUser | false) => {
    if (error) return next(error);
    if (!user) {
      response.status(401).json({ error: { code: "INVALID_CREDENTIALS", message: "Email or password is incorrect", requestId: request.requestId } });
      return;
    }

    request.logIn(user, { session: true, keepSessionInfo: false }, (loginError) => {
      if (loginError) return next(loginError);
      request.session.absoluteExpiresAt = Date.now() + ABSOLUTE_SESSION_MS;
      request.session.csrfToken = randomBytes(32).toString("base64url");
      request.session.save((saveError) => {
        if (saveError) return next(saveError);
        response.json({ data: serializePublicUser(request.user) });
      });
    });
  })(request, response, next);
});

router.post("/logout", requireAuthenticated, requireCsrfToken, (request, response, next) => {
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
      response.json({ data: { ok: true } });
    });
  });
});

router.get("/me", requireAuthenticated, (request, response) => {
  response.json({ data: serializePublicUser(request.user) });
});

export const authRouter = router;
