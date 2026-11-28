import { Request, Response, NextFunction } from "express";
import { catalogueService } from "../services/catalogue.service.js";
import { availabilityService } from "../services/availability.service.js";
import { reelRepository } from "../repositories/reel.repository.js";
import { ValidationError } from "../utils/errors.js";

export class PublicController {
  async getBusinessProfile(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const profile = await catalogueService.getPublicProfile();
      res.json({
        data: profile,
        meta: {},
      });
    } catch (err) {
      next(err);
    }
  }

  async getActiveServices(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const services = await catalogueService.getActiveServices();
      res.json({
        data: services,
        meta: {
          count: services.length,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async getServiceById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { serviceId } = req.params;
      const id = Array.isArray(serviceId) ? serviceId[0] : serviceId;
      const service = await catalogueService.getActiveService(id);
      res.json({
        data: service,
        meta: {},
      });
    } catch (err) {
      next(err);
    }
  }

  async getPublishedPortfolio(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const items = await catalogueService.getPublishedPortfolio();
      res.json({
        data: items,
        meta: {
          count: items.length,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async getActiveReels(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const reels = await reelRepository.findActiveReels();
      res.json({
        data: reels,
        meta: {
          count: reels.length,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async getAvailability(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { from, to, serviceId } = req.query;

      if (!from || typeof from !== "string") {
        throw new ValidationError("Query parameter 'from' is required (ISO 8601).");
      }
      if (!to || typeof to !== "string") {
        throw new ValidationError("Query parameter 'to' is required (ISO 8601).");
      }

      // Handle unencoded '+' converted to space in query params (e.g. 2027-02-14T00:00:00 05:30)
      const cleanFrom = from.includes(" ") ? from.replace(/ /g, "+") : from;
      const cleanTo = to.includes(" ") ? to.replace(/ /g, "+") : to;

      const fromDate = new Date(cleanFrom);
      const toDate = new Date(cleanTo);

      const availability = await availabilityService.getPublicAvailability(
        fromDate,
        toDate,
        typeof serviceId === "string" ? serviceId : undefined
      );

      res.json({
        data: availability,
        meta: {
          from: fromDate.toISOString(),
          to: toDate.toISOString(),
        },
      });
    } catch (err) {
      next(err);
    }
  }
}

export const publicController = new PublicController();
