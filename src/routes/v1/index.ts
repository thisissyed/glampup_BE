import { Router } from "express";
import { requireAdmin } from "../../middleware/auth.middleware.js";
import { adminBookingController } from "../../controllers/admin-booking.controller.js";
import publicRoutes from "./public.routes.js";
import bookingRoutes from "./booking.routes.js";
import authRoutes from "./auth.routes.js";
import adminBookingRoutes from "./admin-booking.routes.js";
import adminPaymentRoutes from "./admin-payment.routes.js";
import adminContentRoutes from "./admin-content.routes.js";
import adminAvailabilityRoutes from "./admin-availability.routes.js";
import adminSettingsRoutes from "./admin-settings.routes.js";
import adminServiceRoutes from "./admin-service.routes.js";
import adminReelRoutes from "./admin-reel.routes.js";
import customerRoutes from "./customer.routes.js";

const router = Router();

// 1. Public Catalogue & Availability routes
router.use("/public", publicRoutes);

// 2. Guest Booking routes
router.use("/bookings", bookingRoutes);

// 3. Customer OTP Auth & Tracking routes
router.use(customerRoutes);

// 4. Admin Auth routes (/api/v1/admin/auth and /api/v1/auth)
router.use("/admin/auth", authRoutes);
router.use("/auth", authRoutes);

// 5. Admin Booking Management routes (/api/v1/admin/bookings and /api/v1/dashboard/bookings)
router.use("/admin/bookings", adminBookingRoutes);
router.use("/dashboard/bookings", adminBookingRoutes);
router.use("/dashboard/requests", adminBookingRoutes);

// Dashboard overview routes
router.get("/dashboard/overview", requireAdmin, (req, res, next) => adminBookingController.getDashboardOverview(req, res, next));
router.get("/admin/dashboard/overview", requireAdmin, (req, res, next) => adminBookingController.getDashboardOverview(req, res, next));

// 6. Admin Payment Verification routes (/api/v1/admin/payments and /api/v1/dashboard/payments)
router.use("/admin/payments", adminPaymentRoutes);
router.use("/dashboard/payments", adminPaymentRoutes);

// 7. Admin Content & Portfolio routes (/api/v1/admin/content and /api/v1/dashboard/portfolio)
router.use("/admin/content", adminContentRoutes);
router.use("/dashboard/portfolio", adminContentRoutes);

// 8. Admin Availability CRUD routes (/api/v1/admin/availability and /api/v1/dashboard/availability)
router.use("/admin/availability", adminAvailabilityRoutes);
router.use("/dashboard/availability", adminAvailabilityRoutes);

// 9. Admin Settings routes (/api/v1/admin/settings and /api/v1/dashboard/settings)
router.use("/admin/settings", adminSettingsRoutes);
router.use("/dashboard/settings", adminSettingsRoutes);

// 10. Service management CRUD routes (/api/v1/admin/services and /api/v1/dashboard/services)
router.use("/admin/services", adminServiceRoutes);
router.use("/dashboard/services", adminServiceRoutes);

// 11. Featured Reels CRUD routes (/api/v1/admin/reels and /api/v1/dashboard/reels)
router.use("/admin/reels", adminReelRoutes);
router.use("/dashboard/reels", adminReelRoutes);

// Health / ping
router.get("/ping", (_req, res) => {
  res.json({
    data: {
      message: "Glamup API v1 operational",
      timestamp: new Date().toISOString(),
    },
    meta: {},
  });
});

export default router;
