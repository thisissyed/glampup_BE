import { Router } from "express";
import rateLimit from "express-rate-limit";
import { authController } from "../../controllers/auth.controller.js";
import { requireAdmin } from "../../middleware/auth.middleware.js";

const router = Router();

// Strict rate limiter for owner login (prevents brute-force)
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10, // 10 attempts per 15 minutes
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: "RATE_LIMITED",
      message: "Too many login attempts. Please wait 15 minutes.",
    },
  },
});

router.post("/login", loginLimiter, (req, res, next) => authController.login(req, res, next));
router.post("/logout", (req, res, next) => authController.logout(req, res, next));
router.get("/session", requireAdmin, (req, res, next) => authController.getSession(req, res, next));

export default router;
