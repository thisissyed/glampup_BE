import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import { pinoHttp } from "pino-http";
import { env } from "./config/env.js";
import { logger } from "./utils/logger.js";
import { requestIdMiddleware } from "./middleware/request-id.middleware.js";
import { errorHandlerMiddleware } from "./middleware/error-handler.middleware.js";
import { checkDatabaseHealth } from "./config/database.js";
import v1Routes from "./routes/v1/index.js";
import { NotFoundError } from "./utils/errors.js";

export function createApp(): express.Application {
  const app = express();

  // 1. Security headers & CORS
  app.use(helmet());
  app.use(
    cors({
      origin: env.FRONTEND_ORIGIN.split(",").map((s) => s.trim()),
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id", "Idempotency-Key"],
    })
  );

  // 2. Request body & cookies
  app.use(express.json({ limit: "100kb" }));
  app.use(express.urlencoded({ extended: true, limit: "100kb" }));
  app.use(cookieParser(env.SESSION_SECRET));

  // 3. Request identification & logging
  app.use(requestIdMiddleware);

  // Return empty response for browser favicon queries without cluttering logs
  app.get("/favicon.ico", (_req, res) => {
    res.status(204).end();
  });

  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => req.id || "unknown",
      autoLogging: {
        ignore: (req) =>
          req.url?.includes("/health") ||
          req.url?.includes("/favicon.ico"),
      },
      serializers: {
        req: (req) => ({
          id: req.id,
          method: req.method,
          url: req.url,
        }),
        res: (res) => ({
          statusCode: res.statusCode,
        }),
      },
      customSuccessMessage: (req, res, responseTime) => {
        return `${req.method} ${req.url} ${res.statusCode} (${Math.round(responseTime)}ms)`;
      },
      customErrorMessage: (req, res, err) => {
        return `${req.method} ${req.url} ${res.statusCode} - ${err.message}`;
      },
    })
  );

  // 4. Global Rate Limiter
  const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: {
        code: "RATE_LIMITED",
        message: "Too many requests. Please try again later.",
      },
    },
  });
  app.use(globalLimiter);

  // 5. Health Check Endpoint (/api/v1/health)
  app.get("/api/v1/health", async (req, res) => {
    const isDbAlive = await checkDatabaseHealth();
    const status = isDbAlive ? 200 : 503;

    res.status(status).json({
      data: {
        status: isDbAlive ? "ok" : "degraded",
        uptime: process.uptime(),
        database: isDbAlive ? "connected" : "unreachable",
        timestamp: new Date().toISOString(),
      },
      meta: {},
    });
  });

  // 6. Mount v1 API routes
  app.use("/api/v1", v1Routes);

  // 7. 404 handler
  app.use((_req, _res, next) => {
    next(new NotFoundError("Endpoint not found"));
  });

  // 8. Central Error Handler
  app.use(errorHandlerMiddleware);

  return app;
}

export const app = createApp();
