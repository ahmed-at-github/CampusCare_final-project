import type { SessionUser } from "./auth.js";

declare global {
  namespace Express {
    interface Request {
      requestId: string;
    }

    interface User extends SessionUser {}
  }
}

declare module "express-session" {
  interface SessionData {
    csrfToken?: string;
    absoluteExpiresAt?: number;
  }
}

export {};
