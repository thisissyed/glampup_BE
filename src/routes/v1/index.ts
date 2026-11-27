import { Router } from "express";
import { pool } from "../../config/database.js";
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

// 10. Service management routes
router.post(["/services/:serviceId/toggle-active", "/admin/services/:serviceId/toggle-active", "/dashboard/services/:serviceId/toggle-active"], requireAdmin, async (req, res, next) => {
  try {
    const { serviceId } = req.params;
    const { isActive } = req.body;
    const { rows } = await pool.query(
      "UPDATE services SET is_active = $1, updated_at = NOW() WHERE id = $2 RETURNING *",
      [isActive ?? true, serviceId]
    );
    res.json({
      data: {
        success: true,
        id: serviceId,
        isActive: rows[0]?.is_active ?? isActive,
      },
      meta: {},
    });
  } catch (err) {
    next(err);
  }
});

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
