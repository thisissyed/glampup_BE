import { Request, Response, NextFunction } from "express";
import { bookingService } from "../services/booking.service.js";
import { paymentService } from "../services/payment.service.js";
import { createBookingSchema } from "../validators/booking.validator.js";
import { paymentClaimSchema } from "../validators/payment.validator.js";
import { UnauthenticatedError, ValidationError } from "../utils/errors.js";

export class BookingController {
  async submitPaymentClaim(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { bookingId } = req.params;
      const id = Array.isArray(bookingId) ? bookingId[0] : bookingId;

      const authHeader = req.header("authorization");
      const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
      const customHeaderToken = req.header("x-booking-token");
      const queryToken = typeof req.query.token === "string" ? req.query.token : null;

      const token = bearerToken || customHeaderToken || queryToken;
      if (!token) {
        throw new UnauthenticatedError("Missing booking access token for payment claim.");
      }

      const validatedInput = paymentClaimSchema.parse(req.body);
      const result = await paymentService.submitAdvancePaymentClaim(id, token, validatedInput);

      res.status(201).json({
        data: result,
        meta: {},
      });
    } catch (err) {
      next(err);
    }
  }

  async createBooking(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const validatedInput = createBookingSchema.parse(req.body);
      const result = await bookingService.createGuestBooking(validatedInput);

      res.status(201).json({
        data: result,
        meta: {},
      });
    } catch (err) {
      next(err);
    }
  }

  async getBookingStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { bookingId } = req.params;
      const id = Array.isArray(bookingId) ? bookingId[0] : bookingId;

      // Extract access token from Authorization header or custom header or query
      const authHeader = req.header("authorization");
      const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
      const customHeaderToken = req.header("x-booking-token");
      const queryToken = typeof req.query.token === "string" ? req.query.token : null;

      const token = bearerToken || customHeaderToken || queryToken;
      if (!token) {
        throw new UnauthenticatedError("Missing booking access token.");
      }

      const status = await bookingService.getBookingStatus(id, token);
      res.json({
        data: status,
        meta: {},
      });
    } catch (err) {
      next(err);
    }
  }

  async requestBookingAccess(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const reference = req.body.reference || req.params.bookingId;
      const phone = req.body.phone;

      if (!reference || !phone) {
        throw new ValidationError("Booking reference and phone number are required.");
      }

      const result = await bookingService.requestBookingAccess(reference, phone);
      res.json({
        data: result,
        meta: {
          message: "Booking access granted.",
        },
      });
    } catch (err) {
      next(err);
    }
  }
}

export const bookingController = new BookingController();
