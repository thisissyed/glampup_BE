import { Router } from "express";
import { reelRepository } from "../../repositories/reel.repository.js";
import { requireAdmin } from "../../middleware/auth.middleware.js";
import { ValidationError, NotFoundError } from "../../utils/errors.js";

const router = Router();

// Require admin authentication for all routes
router.use(requireAdmin);

// 1. List all reels for admin
router.get("/", async (_req, res, next) => {
  try {
    const reels = await reelRepository.findAllReels();
    res.json({
      data: reels,
      meta: {
        total: reels.length,
      },
    });
  } catch (err) {
    next(err);
  }
});

// 2. Create new featured reel
router.post("/", async (req, res, next) => {
  try {
    const {
      title,
      lookCategory,
      instagramUrl,
      thumbnailUrl,
      videoPreviewUrl,
      viewCountRaw,
      viewCountDisplay,
      audioTitle,
      captionSnippet,
      displayOrder,
      isFeatured,
      isActive,
    } = req.body || {};

    if (!title || typeof title !== "string" || title.trim().length < 2) {
      throw new ValidationError("Reel title must be at least 2 characters.");
    }

    if (!instagramUrl || typeof instagramUrl !== "string") {
      throw new ValidationError("Valid Instagram Reel URL is required.");
    }

    if (!thumbnailUrl || typeof thumbnailUrl !== "string") {
      throw new ValidationError("Cover/Thumbnail URL is required.");
    }

    if (!viewCountDisplay || typeof viewCountDisplay !== "string") {
      throw new ValidationError("View count display (e.g. '2.4M') is required.");
    }

    const created = await reelRepository.createReel({
      title: title.trim(),
      lookCategory: lookCategory ? String(lookCategory).trim() : "Bridal Glam",
      instagramUrl: instagramUrl.trim(),
      thumbnailUrl: thumbnailUrl.trim(),
      videoPreviewUrl: videoPreviewUrl ? String(videoPreviewUrl).trim() : undefined,
      viewCountRaw: viewCountRaw ? Number(viewCountRaw) : undefined,
      viewCountDisplay: viewCountDisplay.trim(),
      audioTitle: audioTitle ? String(audioTitle).trim() : undefined,
      captionSnippet: captionSnippet ? String(captionSnippet).trim() : undefined,
      displayOrder: displayOrder !== undefined ? Number(displayOrder) : 0,
      isFeatured: isFeatured !== undefined ? Boolean(isFeatured) : true,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
    });

    res.status(201).json({
      data: created,
      meta: {},
    });
  } catch (err) {
    next(err);
  }
});

// 3. Get single reel by ID
router.get("/:reelId", async (req, res, next) => {
  try {
    const { reelId } = req.params;
    const reel = await reelRepository.findReelById(reelId);
    if (!reel) {
      throw new NotFoundError(`Reel with ID '${reelId}' not found.`);
    }

    res.json({
      data: reel,
      meta: {},
    });
  } catch (err) {
    next(err);
  }
});

// 4. Update reel
router.put("/:reelId", async (req, res, next) => {
  try {
    const { reelId } = req.params;
    const {
      title,
      lookCategory,
      instagramUrl,
      thumbnailUrl,
      videoPreviewUrl,
      viewCountRaw,
      viewCountDisplay,
      audioTitle,
      captionSnippet,
      displayOrder,
      isFeatured,
      isActive,
    } = req.body || {};

    const updated = await reelRepository.updateReel(reelId, {
      title: title !== undefined ? String(title).trim() : undefined,
      lookCategory: lookCategory !== undefined ? String(lookCategory).trim() : undefined,
      instagramUrl: instagramUrl !== undefined ? String(instagramUrl).trim() : undefined,
      thumbnailUrl: thumbnailUrl !== undefined ? String(thumbnailUrl).trim() : undefined,
      videoPreviewUrl: videoPreviewUrl !== undefined ? (videoPreviewUrl ? String(videoPreviewUrl).trim() : null) : undefined,
      viewCountRaw: viewCountRaw !== undefined ? Number(viewCountRaw) : undefined,
      viewCountDisplay: viewCountDisplay !== undefined ? String(viewCountDisplay).trim() : undefined,
      audioTitle: audioTitle !== undefined ? (audioTitle ? String(audioTitle).trim() : null) : undefined,
      captionSnippet: captionSnippet !== undefined ? (captionSnippet ? String(captionSnippet).trim() : null) : undefined,
      displayOrder: displayOrder !== undefined ? Number(displayOrder) : undefined,
      isFeatured: isFeatured !== undefined ? Boolean(isFeatured) : undefined,
      isActive: isActive !== undefined ? Boolean(isActive) : undefined,
    });

    if (!updated) {
      throw new NotFoundError(`Reel with ID '${reelId}' not found.`);
    }

    res.json({
      data: updated,
      meta: {},
    });
  } catch (err) {
    next(err);
  }
});

// 5. Toggle active
router.post("/:reelId/toggle-active", async (req, res, next) => {
  try {
    const { reelId } = req.params;
    const { isActive } = req.body || {};

    const updated = await reelRepository.toggleActive(reelId, isActive !== undefined ? Boolean(isActive) : undefined);
    if (!updated) {
      throw new NotFoundError(`Reel with ID '${reelId}' not found.`);
    }

    res.json({
      data: {
        success: true,
        id: updated.id,
        isActive: updated.isActive,
      },
      meta: {},
    });
  } catch (err) {
    next(err);
  }
});

// 6. Delete reel
router.delete("/:reelId", async (req, res, next) => {
  try {
    const { reelId } = req.params;
    const deleted = await reelRepository.deleteReel(reelId);
    if (!deleted) {
      throw new NotFoundError(`Reel with ID '${reelId}' not found.`);
    }

    res.json({
      data: {
        success: true,
        message: "Reel deleted successfully.",
      },
      meta: {},
    });
  } catch (err) {
    next(err);
  }
});

export default router;
