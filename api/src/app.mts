import { randomUUID } from "node:crypto";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { authRouter } from "./routes/auth.js";
import { complaintsRouter } from "./routes/complaints.js";
import { adminRouter } from "./routes/admin.js";
import { notificationsRouter } from "./routes/notifications.js";
import { aiRouter } from "./routes/ai.js";
import { routingSuggestionsRouter } from "./routes/routingSuggestions.js";
import { feedbackRouter } from "./routes/feedback.js";
import { publicRouter } from "./routes/public.js";
import { analyticsRouter } from "./routes/analytics.js";
import { sessionMiddleware } from "./auth/session.js";
import { passport } from "./auth/passport.js";
import { isDatabaseReady } from "./services/health.js";
import { AppError, errorHandler } from "./middleware/errors.js";
import { config } from "./config.js";

export const app = express();
export default app;
app.disable("x-powered-by");
app.set("trust proxy", config.TRUST_PROXY_HOPS);
app.use((request, response, next) => {
  request.requestId = randomUUID();
  response.setHeader("X-Request-Id", request.requestId);
  next();
});
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:"],
      connectSrc: ["'self'", config.WEB_ORIGIN, ...(config.AWS_ENDPOINT_URL_S3 ? [config.AWS_ENDPOINT_URL_S3] : [])],
    },
  },
}));
app.use(cors({
  origin: config.WEB_ORIGIN,
  credentials: true,
  methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "X-CSRF-Token"],
}));
app.use(express.json({ limit: "32kb" }));
app.use(sessionMiddleware);
app.use(passport.initialize());
app.use(passport.session());

app.get("/api/health", (_request, response) => {
  response.json({ data: { status: "ok" } });
});

app.get("/api/ready", async (_request, response) => {
  if (!await isDatabaseReady()) {
    response.status(503).json({ error: { code: "NOT_READY", message: "Database is unavailable" } });
    return;
  }
  response.json({ data: { status: "ready" } });
});

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/admin", adminRouter);
app.use("/api/v1/notifications", notificationsRouter);
app.use("/api/v1/ai", aiRouter);
app.use("/api/v1/routing-suggestions", routingSuggestionsRouter);
app.use("/api/v1/feedback", feedbackRouter);
app.use("/api/v1/analytics", analyticsRouter);
app.use("/api/public", publicRouter);
app.use("/api/v1", complaintsRouter);
app.use((_request, _response, next) => next(new AppError(404, "NOT_FOUND", "Route not found")));
app.use(errorHandler);
