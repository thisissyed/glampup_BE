import { Router } from "express";
import { adminAvailabilityController } from "../../controllers/admin-availability.controller.js";
import { requireAdmin } from "../../middleware/auth.middleware.js";

const router = Router();

router.use(requireAdmin);

router.get("/", (req, res, next) => adminAvailabilityController.listSlots(req, res, next));
router.post("/", (req, res, next) => adminAvailabilityController.createSlot(req, res, next));
router.delete("/:slotId", (req, res, next) => adminAvailabilityController.deleteSlot(req, res, next));

export default router;
