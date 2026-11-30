import { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import { AppError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";

export function errorHandlerMiddleware(
  err: Error,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  next: NextFunction
): void {
  const requestId = req.id || "unknown";

  // Handle known AppErrors
  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      logger.error(
        {
          requestId,
          method: req.method,
          url: req.originalUrl,
          statusCode: err.statusCode,
          errorCode: err.errorCode,
          message: err.message,
          stack: err.stack,
        },
        `[API ERROR ${err.statusCode}] ${err.errorCode}: ${err.message}`
      );
    } else {
      logger.warn(
        {
          requestId,
          method: req.method,
          url: req.originalUrl,
          statusCode: err.statusCode,
          errorCode: err.errorCode,
          message: err.message,
          details: err.details,
        },
        `[API WARN ${err.statusCode}] ${err.errorCode}: ${err.message}`
      );
    }

    res.status(err.statusCode).json({
      error: {
        code: err.errorCode,
        message: err.message,
        details: err.details || [],
      },
      requestId,
    });
    return;
  }

  // Handle Zod validation errors
  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
      code: issue.code,
    }));

    logger.warn(
      {
        requestId,
        method: req.method,
        url: req.originalUrl,
        details,
      },
      `[VALIDATION_ERROR] Invalid request payload for ${req.method} ${req.originalUrl}`
    );

    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "The request contains invalid fields.",
        details,
      },
      requestId,
    });
    return;
  }

  // Handle PostgreSQL exclusion violation (GiST 23P01)
  const pgErr = err as { code?: string; constraint?: string };
  if (pgErr.code === "23P01" || pgErr.constraint === "exclude_overlapping_active_bookings") {
    logger.warn(
      { requestId, method: req.method, url: req.originalUrl },
      "[SLOT_CONFLICT] Selected booking time overlaps with an existing confirmed booking"
    );
    res.status(409).json({
      error: {
        code: "SLOT_CONFLICT",
        message: "The selected time is no longer available.",
        details: [],
      },
      requestId,
    });
    return;
  }

  // Catch-all unhandled internal errors
  logger.error(
    {
      err,
      requestId,
      url: req.originalUrl,
      method: req.method,
      stack: err.stack,
    },
    `[INTERNAL_ERROR 500] Unhandled server error in ${req.method} ${req.originalUrl}: ${err.message}`
  );

  res.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "An unexpected error occurred.",
      details: [],
    },
    requestId,
  });
}
