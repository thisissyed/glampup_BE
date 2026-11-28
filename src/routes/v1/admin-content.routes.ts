import { Router } from "express";
import { adminContentController } from "../../controllers/admin-content.controller.js";
import { requireAdmin } from "../../middleware/auth.middleware.js";

const router = Router();

router.use(requireAdmin);

router.post("/upload-intents", (req, res, next) => adminContentController.createUploadIntent(req, res, next));
router.get("/", (req, res, next) => adminContentController.listContent(req, res, next));
router.post("/", (req, res, next) => adminContentController.saveContentMetadata(req, res, next));
router.post("/:contentId/publish", (req, res, next) => adminContentController.publish(req, res, next));
router.post("/:contentId/unpublish", (req, res, next) => adminContentController.unpublish(req, res, next));
router.delete("/:contentId", (req, res, next) => adminContentController.deleteContent(req, res, next));

export default router;
