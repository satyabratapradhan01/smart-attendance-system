import express from "express";
import type { ErrorRequestHandler, RequestHandler } from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { rateLimit } from "express-rate-limit";
import { env } from "./config/env.js";
import adminRouter from "./routes/admin.js";
import attendanceRouter from "./routes/attendance.js";
import authRouter from "./routes/auth.js";
import exportsRouter from "./routes/exports.js";
import notificationsRouter from "./routes/notifications.js";
import sessionsRouter from "./routes/sessions.js";

const app = express();

app.set("trust proxy", env.TRUST_PROXY);
app.disable("x-powered-by");

app.use(
  helmet({
    crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
  }),
);
app.use(
  cors({
    origin: [...env.ALLOWED_ORIGINS],
    credentials: true,
  }),
);
app.use(cookieParser());
app.use(express.json({ limit: env.JSON_BODY_LIMIT }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: (req) => req.path === "/health",
  message: {
    success: false,
    error: "Too many requests, please try again later",
  },
});

app.use("/api", apiLimiter);

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    status: "ok",
    message: "Backend is running!",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/admin", adminRouter);
app.use("/api/v1/exports", exportsRouter);
app.use("/api/v1/notifications", notificationsRouter);
app.use("/api/v1", sessionsRouter);
app.use("/api/v1", attendanceRouter);

const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({
    success: false,
    error: "Route not found",
  });
};

app.use(notFoundHandler);

interface HttpErrorLike {
  status?: number;
  statusCode?: number;
  type?: string;
}

const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  const httpErr =
    typeof err === "object" && err !== null ? (err as HttpErrorLike) : {};

  if (
    err instanceof SyntaxError &&
    (httpErr.status === 400 || httpErr.type === "entity.parse.failed")
  ) {
    res.status(400).json({
      success: false,
      error: "Invalid JSON payload",
    });
    return;
  }

  if (httpErr.type === "entity.too.large" || httpErr.status === 413) {
    res.status(413).json({
      success: false,
      error: "Request payload too large",
    });
    return;
  }

  res.status(500).json({
    success: false,
    error: "Internal server error",
  });
};

app.use(errorHandler);

export default app;
