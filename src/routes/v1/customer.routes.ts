import { Router } from "express";
import rateLimit from "express-rate-limit";
import { customerController } from "../../controllers/customer.controller.js";

const router = Router();

const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === "test" ? 1000 : 10,
  message: { error: { code: "RATE_LIMITED", message: "Too many OTP requests. Please wait." } },
});

router.post("/auth/otp/request", otpLimiter, (req, res, next) => customerController.requestOtp(req, res, next));
router.post("/auth/otp/verify", otpLimiter, (req, res, next) => customerController.verifyOtp(req, res, next));
router.get("/customer/bookings", (req, res, next) => customerController.getMyBookings(req, res, next));

export default router;
