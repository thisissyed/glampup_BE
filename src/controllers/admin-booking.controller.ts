import { Request, Response, NextFunction } from "express";
import { bookingService } from "../services/booking.service.js";
import { quotationService } from "../services/quotation.service.js";
import { issueQuotationSchema } from "../validators/quotation.validator.js";
import { BookingStatus } from "../types/index.js";

export class AdminBookingController {
  async issueQuotation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { bookingId } = req.params;
      const id = Array.isArray(bookingId) ? bookingId[0] : bookingId;

      const validatedInput = issueQuotationSchema.parse(req.body);
      const result = await quotationService.issueQuotation(id, validatedInput);

      res.status(201).json({
        data: result,
        meta: {
          message: "Quotation issued successfully. Time slot has been reserved.",
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async listBookings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { status, from, to, page, limit } = req.query;

      const result = await bookingService.listBookingsForAdmin({
        status: typeof status === "string" ? (status as BookingStatus) : undefined,
        from: typeof from === "string" ? from : undefined,
        to: typeof to === "string" ? to : undefined,
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
      });

      res.json({
        data: result.bookings,
        meta: {
          total: result.total,
          page: result.page,
          limit: result.limit,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async getBookingDetail(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { bookingId } = req.params;
      const id = Array.isArray(bookingId) ? bookingId[0] : bookingId;

      const booking = await bookingService.getBookingDetailsForAdmin(id);
      res.json({
        data: booking,
        meta: {},
      });
    } catch (err) {
      next(err);
    }
  }

  async rejectBooking(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { bookingId } = req.params;
      const id = Array.isArray(bookingId) ? bookingId[0] : bookingId;
      const { reason } = req.body || {};

      const updated = await bookingService.rejectBooking(id, reason);
      res.json({
        data: updated,
        meta: {
          message: "Booking request rejected.",
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async cancelBooking(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { bookingId } = req.params;
      const id = Array.isArray(bookingId) ? bookingId[0] : bookingId;
      const { reason } = req.body || {};

      const updated = await bookingService.cancelBooking(id, reason);
      res.json({
        data: updated,
        meta: {
          message: "Booking cancelled.",
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async completeBooking(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { bookingId } = req.params;
      const id = Array.isArray(bookingId) ? bookingId[0] : bookingId;

      const updated = await bookingService.completeBooking(id);
      res.json({
        data: updated,
        meta: {
          message: "Booking completed.",
        },
      });
    } catch (err) {
      next(err);
    }
  }

  async getDashboardOverview(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const overview = await bookingService.getDashboardOverview();
      res.json({
        data: overview,
        meta: {},
      });
    } catch (err) {
      next(err);
    }
  }
}

export const adminBookingController = new AdminBookingController();
