import { Request, Response, NextFunction } from "express";
import { authService } from "../services/auth.service.js";
import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";

export class AuthController {
  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const email = req.body.email || "rs0256346@gmail.com";
      const secret = req.body.secret || req.body.password;

      logger.info(
        { email, ip: req.ip, method: req.method },
        `[AUTH] Admin login attempt for: ${email}`
      );

      const token = await authService.authenticateOwnerWithCredentials(email, secret);

      // Set secure HTTP-only cookie
      res.cookie("admin_session", token, {
        httpOnly: true,
        secure: env.NODE_ENV === "production",
        sameSite: env.NODE_ENV === "production" ? "none" : "lax",
        maxAge: 24 * 60 * 60 * 1000, // 24 hours
      });

      logger.info(
        { email, ip: req.ip },
        `[AUTH] Admin login successful for: ${email}`
      );

      res.json({
        data: {
          authenticated: true,
          role: "admin",
          token,
          user: {
            id: "admin-owner",
            email,
            name: "Rumsha",
            role: "artist",
          },
          message: "Authentication successful.",
        },
        meta: {},
      });
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      logger.warn(
        { email: req.body.email, ip: req.ip, reason: errorMessage },
        `[AUTH] Admin login failed: ${errorMessage}`
      );
      next(err);
    }
  }

  async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      logger.info({ ip: req.ip }, "[AUTH] Admin logged out");

      res.clearCookie("admin_session", {
        httpOnly: true,
        secure: env.NODE_ENV === "production",
        sameSite: env.NODE_ENV === "production" ? "none" : "lax",
      });

      res.json({
        data: {
          authenticated: false,
          message: "Logged out successfully.",
        },
        meta: {},
      });
    } catch (err) {
      next(err);
    }
  }

  async getSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      logger.debug(
        { ip: req.ip, admin: req.admin },
        "[AUTH] Current admin session checked"
      );

      res.json({
        data: {
          authenticated: true,
          admin: req.admin,
          user: {
            id: "admin-owner",
            email: "rs0256346@gmail.com",
            name: "Rumsha",
            role: "artist",
          },
        },
        meta: {},
      });
    } catch (err) {
      next(err);
    }
  }
}

export const authController = new AuthController();
