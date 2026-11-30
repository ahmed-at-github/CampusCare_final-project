import { z } from "zod";

const environmentSchema = z.object({
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().url().refine((value) => value.startsWith("postgresql://") || value.startsWith("postgres://"), "Must be a PostgreSQL connection URL"),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  SESSION_SECRET: z.string().min(32),
  WEB_ORIGIN: z.string().url().default("http://localhost:5173"),
  INSTITUTIONAL_EMAIL_DOMAINS: z.string().default("iiuc.edu")
    .transform((value) => value.split(",").map((domain) => domain.trim().toLowerCase()).filter(Boolean))
    .refine((domains) => domains.length > 0, "At least one institutional email domain is required"),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(0),
  AWS_REGION: z.string().trim().min(1).optional(),
  AWS_ENDPOINT_URL_S3: z.string().url().optional(),
  AWS_ACCESS_KEY_ID: z.string().trim().min(1).optional(),
  AWS_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  NEON_BUCKET: z.string().trim().min(1).default("complaint-attachments"),
  AI_ASSIST_ENABLED: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
  GEMINI_DATA_SHARING_DISABLED: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
  GEMINI_API_KEY: z.string().trim().min(1).optional(),
  GEMINI_MODEL: z.string().trim().min(1).default("gemini-3.8-flash"),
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
