import { Router } from "express";
import { adminPaymentController } from "../../controllers/admin-payment.controller.js";
import { requireAdmin } from "../../middleware/auth.middleware.js";

const router = Router();

// Every admin payment route strictly requires requireAdmin
router.use(requireAdmin);

router.get("/", (req, res, next) => adminPaymentController.listPayments(req, res, next));
router.get("/:paymentId", (req, res, next) => adminPaymentController.getPaymentDetail(req, res, next));
router.post("/:paymentId/verify", (req, res, next) => adminPaymentController.verifyPayment(req, res, next));
router.post("/:paymentId/reject", (req, res, next) => adminPaymentController.rejectPayment(req, res, next));

export default router;
