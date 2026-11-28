import { Router } from "express";
import { publicController } from "../../controllers/public.controller.js";

const router = Router();

router.get("/business", (req, res, next) => publicController.getBusinessProfile(req, res, next));
router.get("/profile", (req, res, next) => publicController.getBusinessProfile(req, res, next));
router.get("/contact", (req, res, next) => publicController.getBusinessProfile(req, res, next));
router.get("/services", (req, res, next) => publicController.getActiveServices(req, res, next));
router.get("/services/:serviceId", (req, res, next) => publicController.getServiceById(req, res, next));
router.get("/portfolio", (req, res, next) => publicController.getPublishedPortfolio(req, res, next));
router.get("/reels", (req, res, next) => publicController.getActiveReels(req, res, next));
router.get("/availability", (req, res, next) => publicController.getAvailability(req, res, next));

export default router;
