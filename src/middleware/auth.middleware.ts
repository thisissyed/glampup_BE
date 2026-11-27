import { Request, Response, NextFunction } from "express";
import { authService, AdminSession } from "../services/auth.service.js";
import { UnauthenticatedError } from "../utils/errors.js";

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
    if (!token) {
      throw new UnauthenticatedError("Admin authentication required.");
    }

    const session = authService.verifyAdminSessionToken(token);
    req.admin = session;
    next();
  } catch (err) {
    next(err);
  }
}
