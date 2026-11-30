import { Request, Response, NextFunction } from "express";
import { contentService } from "../services/content.service.js";
import { z } from "zod";
import { NotFoundError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";

const uploadIntentSchema = z.object({
  fileName: z.string().min(1, "fileName is required"),
  mimeType: z.string().min(1, "mimeType is required"),
  fileSizeBytes: z.coerce.number().positive("fileSizeBytes must be a positive number"),
});

const saveContentSchema = z.object({
  title: z.string().min(1, "title is required"),
  description: z.string().optional(),
  category: z.string().default("portfolio"),
  mimeType: z.string().min(1),
  publicUrl: z.string().url("Valid publicUrl is required"),
  thumbnailUrl: z.string().url().optional().or(z.literal("")),
  fileSizeBytes: z.coerce.number().nonnegative(),
  width: z.coerce.number().optional(),
  height: z.coerce.number().optional(),
  durationSeconds: z.coerce.number().optional(),
  displayOrder: z.coerce.number().default(0),
  consentGiven: z.boolean().default(false),
});

export class AdminContentController {
  async createUploadIntent(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const input = uploadIntentSchema.parse(req.body);
      const result = await contentService.createUploadIntent(
        input.fileName,
        input.mimeType,
        input.fileSizeBytes
      );

      logger.info(
        { fileName: input.fileName, mimeType: input.mimeType },
        `[ADMIN CONTENT] Created upload intent for file: ${input.fileName}`
      );

      res.status(201).json({
        data: result,
        meta: {},
      });
    } catch (err) {
      next(err);
    }
  }

  async saveContentMetadata(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const input = saveContentSchema.parse(req.body);
      const item = await contentService.saveContentMetadata(input as any);

      logger.info(
        { contentId: item.id, title: item.title, category: item.category, mimeType: item.mimeType },
        `[ADMIN CONTENT] Saved new portfolio media: "${item.title}" (${item.id})`
      );

      res.status(201).json({
        data: item,
        meta: {
          message: "Media metadata saved.",
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async listContent(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const items = await contentService.listAllContentForAdmin();

      logger.debug(
        { count: items.length },
        `[ADMIN CONTENT] Listed all portfolio media items (${items.length} items)`
      );

      res.json({
        data: items,
        meta: {
          total: items.length,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async publish(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { contentId } = req.params;
      const id = Array.isArray(contentId) ? contentId[0] : contentId;

      const updated = await contentService.publishContent(id);

      logger.info({ contentId: id }, `[ADMIN CONTENT] Published media item: ${id}`);

      res.json({
        data: updated,
        meta: {
          message: "Media published to public portfolio.",
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async unpublish(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { contentId } = req.params;
      const id = Array.isArray(contentId) ? contentId[0] : contentId;

      const updated = await contentService.unpublishContent(id);

      logger.info({ contentId: id }, `[ADMIN CONTENT] Unpublished media item: ${id}`);

      res.json({
        data: updated,
        meta: {
          message: "Media unpublished.",
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async deleteContent(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { contentId } = req.params;
      const id = Array.isArray(contentId) ? contentId[0] : contentId;

      const deleted = await contentService.deleteContent(id);
      if (!deleted) {
        throw new NotFoundError(`Content with ID '${id}' not found.`);
      }

      logger.info({ contentId: id }, `[ADMIN CONTENT] Deleted media item: ${id}`);

      res.json({
        data: {
          success: true,
          message: "Media deleted successfully.",
        },
        meta: {},
      });
    } catch (err) {
      next(err);
    }
  }
}

export const adminContentController = new AdminContentController();
