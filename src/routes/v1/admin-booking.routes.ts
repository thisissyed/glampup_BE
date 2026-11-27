import { Router } from "express";
import { adminBookingController } from "../../controllers/admin-booking.controller.js";
import { requireAdmin } from "../../middleware/auth.middleware.js";

const router = Router();

// Every admin booking route strictly requires requireAdmin
router.use(requireAdmin);

router.get("/", (req, res, next) => adminBookingController.listBookings(req, res, next));
router.get("/overview", (req, res, next) => adminBookingController.getDashboardOverview(req, res, next));
router.get("/:bookingId", (req, res, next) => adminBookingController.getBookingDetail(req, res, next));
router.post("/:bookingId/quotations", (req, res, next) => adminBookingController.issueQuotation(req, res, next));
router.post("/:bookingId/reject", (req, res, next) => adminBookingController.rejectBooking(req, res, next));
router.post("/:bookingId/cancel", (req, res, next) => adminBookingController.cancelBooking(req, res, next));
router.post("/:bookingId/complete", (req, res, next) => adminBookingController.completeBooking(req, res, next));

export default router;
