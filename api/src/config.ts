import { z } from "zod";

const environmentSchema = z.object({
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().url().refine((value) => value.startsWith("postgresql://") || value.startsWith("postgres://"), "Must be a PostgreSQL connection URL"),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  SESSION_SECRET: z.string().min(32),
  WEB_ORIGIN: z.string().url().default("http://localhost:5173"),
  INSTITUTIONAL_EMAIL_DOMAINS: z.string().default("ugrad.iiuc.ac.bd")
    // This domain is product policy; stale environment overrides must not allow other domains.
    .transform(() => ["ugrad.iiuc.ac.bd"]),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(0),
  AWS_REGION: z.string().trim().min(1).optional(),
  AWS_ENDPOINT_URL_S3: z.string().url().optional(),
  AWS_ACCESS_KEY_ID: z.string().trim().min(1).optional(),
  AWS_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  NEON_BUCKET: z.string().trim().min(1).default("complaint-attachments"),
  AI_ASSIST_ENABLED: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
  GEMINI_DATA_SHARING_DISABLED: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
  GEMINI_API_KEY: z.string().trim().min(1).optional(),
  GEMINI_MODEL: z.string().trim().min(1).default("gemini-2.5-flash"),
  ROUTING_MODEL_API_URL: z.string().url().optional(),
  ROUTING_MODEL_API_TOKEN: z.string().min(16).optional(),
  ROUTING_SUGGESTION_CCM_ENABLED: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
  ROUTING_SUGGESTION_STUDENT_ENABLED: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
});

const parsed = environmentSchema.safeParse(process.env);
if (!parsed.success) {
  const invalidNames = parsed.error.issues.map((issue) => issue.path.join(".")).join(", ");
  throw new Error(`Invalid API environment variables: ${invalidNames}`);
}

export const config = parsed.data;

if (config.AI_ASSIST_ENABLED && !config.GEMINI_API_KEY) {
  throw new Error("GEMINI_API_KEY is required when AI_ASSIST_ENABLED=true");
}
if (config.AI_ASSIST_ENABLED && !config.GEMINI_DATA_SHARING_DISABLED) {
  throw new Error("GEMINI_DATA_SHARING_DISABLED=true is required when AI_ASSIST_ENABLED=true");
}
if (config.ROUTING_MODEL_API_URL) {
  const url = new URL(config.ROUTING_MODEL_API_URL);
  if (url.username || url.password || url.search || url.hash || url.pathname !== "/") {
    throw new Error("ROUTING_MODEL_API_URL must be an origin without credentials, path, query, or fragment");
  }
  if (url.protocol !== "https:" && !(config.NODE_ENV !== "production" && url.protocol === "http:" && ["localhost", "127.0.0.1", "::1"].includes(url.hostname))) {
    throw new Error("ROUTING_MODEL_API_URL must use HTTPS, except for local development");
  }
}
if (config.NODE_ENV === "production" && (config.ROUTING_SUGGESTION_CCM_ENABLED || config.ROUTING_SUGGESTION_STUDENT_ENABLED) && !config.ROUTING_MODEL_API_TOKEN) {
  throw new Error("ROUTING_MODEL_API_TOKEN is required for production routing suggestions");
}
