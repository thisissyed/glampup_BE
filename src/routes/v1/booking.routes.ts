import { Router } from "express";
import rateLimit from "express-rate-limit";
import { bookingController } from "../../controllers/booking.controller.js";

const router = Router();

// Rate limiter for guest booking requests (prevents automated spam)
const bookingSubmitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30, // 30 requests per 15 minutes per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: "RATE_LIMITED",
      message: "Too many booking requests from this IP. Please try again later.",
    },
  },
});

router.post("/", bookingSubmitLimiter, (req, res, next) => bookingController.createBooking(req, res, next));
router.post("/request", bookingSubmitLimiter, (req, res, next) => bookingController.createBooking(req, res, next));
router.post("/access", (req, res, next) => bookingController.requestBookingAccess(req, res, next));

router.get("/:bookingId/status", (req, res, next) => bookingController.getBookingStatus(req, res, next));
router.get("/:bookingId", (req, res, next) => bookingController.getBookingStatus(req, res, next));
router.post("/:bookingId/access", (req, res, next) => bookingController.requestBookingAccess(req, res, next));

router.post("/:bookingId/payment-claims", (req, res, next) => bookingController.submitPaymentClaim(req, res, next));
router.post("/:bookingId/payment-claim", (req, res, next) => bookingController.submitPaymentClaim(req, res, next));

export default router;
