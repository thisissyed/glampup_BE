import { Request, Response, NextFunction } from "express";
import { authService } from "../services/auth.service.js";
import { env } from "../config/env.js";

export class AuthController {
  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { secret } = req.body;
      const token = authService.authenticateOwner(secret);

      // Set secure HTTP-only cookie
      res.cookie("admin_session", token, {
        httpOnly: true,
        secure: env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 24 * 60 * 60 * 1000, // 24 hours
      });

      res.json({
        data: {
          authenticated: true,
          role: "admin",
          message: "Authentication successful.",
        },
        meta: {},
      });
    } catch (err) {
      next(err);
    }
  }

  async logout(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      res.clearCookie("admin_session", {
        httpOnly: true,
        secure: env.NODE_ENV === "production",
        sameSite: "lax",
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
      res.json({
        data: {
          authenticated: true,
          admin: req.admin,
        },
        meta: {},
      });
    } catch (err) {
      next(err);
    }
  }
}

export const authController = new AuthController();
