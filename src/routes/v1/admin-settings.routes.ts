import { Router } from "express";
import { adminSettingsController } from "../../controllers/admin-settings.controller.js";
import { requireAdmin } from "../../middleware/auth.middleware.js";

const router = Router();

router.use(requireAdmin);

router.get("/", (req, res, next) => adminSettingsController.getSettings(req, res, next));
router.patch("/", (req, res, next) => adminSettingsController.updateSettings(req, res, next));

export default router;
