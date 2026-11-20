import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { Pool } from "pg";
import { config } from "../config.js";

export const SESSION_COOKIE_NAME = "cmp3.sid";
export const IDLE_SESSION_MS = 30 * 60 * 1000;
export const ABSOLUTE_SESSION_MS = 12 * 60 * 60 * 1000;

export const sessionPool = new Pool({ connectionString: config.DATABASE_URL, max: 5 });
const PgSessionStore = connectPgSimple(session);
const store = new PgSessionStore({
  pool: sessionPool,
  tableName: "user_sessions",
  createTableIfMissing: true,
  ttl: IDLE_SESSION_MS / 1000,
});

export const sessionMiddleware = session({
  name: SESSION_COOKIE_NAME,
  store,
  secret: config.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    httpOnly: true,
    secure: config.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: IDLE_SESSION_MS,
  },
});
