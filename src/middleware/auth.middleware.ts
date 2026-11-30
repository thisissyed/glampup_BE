import { Request, Response, NextFunction } from "express";
import { authService, AdminSession } from "../services/auth.service.js";
import { UnauthenticatedError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";

declare global {
  namespace Express {
    interface Request {
      admin?: AdminSession;
    }
  }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  try {
    const cookieToken = req.cookies?.admin_session;
    const authHeader = req.header("authorization");
    const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;

    const token = cookieToken || bearerToken;
    const authMethod = bearerToken ? "bearer_token" : cookieToken ? "cookie" : "none";

    if (!token) {
      logger.warn(
        {
          ip: req.ip,
          method: req.method,
          url: req.originalUrl,
          hasAuthorizationHeader: Boolean(authHeader),
          hasSessionCookie: Boolean(cookieToken),
        },
        "[AUTH] Admin authentication rejected: No token found in Authorization header or admin_session cookie"
      );
      throw new UnauthenticatedError("Admin authentication required. Please log in.");
    }

    const session = authService.verifyAdminSessionToken(token);
    req.admin = session;

    logger.debug(
      {
        method: req.method,
        url: req.originalUrl,
        authMethod,
        role: session.role,
        issuedAt: new Date(session.issuedAt).toISOString(),
      },
      "[AUTH] Admin session verified successfully"
    );

    next();
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    logger.warn(
      {
        ip: req.ip,
        method: req.method,
        url: req.originalUrl,
        reason: errorMessage,
      },
      `[AUTH] Admin verification failure: ${errorMessage}`
    );
    next(err);
  }
}
