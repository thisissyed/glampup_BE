import { Request, Response, NextFunction } from "express";
import { pool } from "../config/database.js";
import { otpService } from "../services/otp.service.js";
import { UnauthenticatedError, ValidationError } from "../utils/errors.js";

export class CustomerController {
  private readonly businessId = "00000000-0000-0000-0000-000000000001";

  async requestOtp(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const identifier = req.body.email || req.body.phone;
      if (!identifier || typeof identifier !== "string") {
        throw new ValidationError("Email address or phone number is required.");
      }

      const result = await otpService.requestOtp(identifier);
      res.json({
        data: result,
        meta: {},
      });
    } catch (err) {
      next(err);
    }
  }

  async verifyOtp(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { challengeId, code } = req.body;
      if (!challengeId || !code) {
        throw new ValidationError("challengeId and code are required.");
      }

      const result = otpService.verifyOtp(challengeId, code);

      res.cookie("customer_session", result.sessionToken, {
        httpOnly: true,
        sameSite: "lax",
        maxAge: 2 * 60 * 60 * 1000,
      });

      res.json({
        data: result,
        meta: { message: "Identity verified successfully." },
      });
    } catch (err) {
      next(err);
    }
  }

  async getMyBookings(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const cookieToken = req.cookies?.customer_session;
      const authHeader = req.header("authorization");
      const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;

      const token = cookieToken || bearerToken;
      if (!token) {
        throw new UnauthenticatedError("Verification required to view customer booking history.");
      }

      const session = otpService.verifyCustomerSession(token);

      const query = `
        SELECT 
          b.id,
          b.status,
          b.event_starts_at,
          b.event_ends_at,
          b.service_name_snapshot,
          b.quoted_total,
          b.advance_required,
          b.balance_due,
          b.created_at
        FROM bookings b
        JOIN customers c ON b.customer_id = c.id
        WHERE (c.phone_e164 = $1 OR c.email = $1) AND b.business_id = $2
        ORDER BY b.event_starts_at DESC;
      `;

      const { rows } = await pool.query(query, [session.identifier, this.businessId]);

      res.json({
        data: rows,
        meta: { total: rows.length },
      });
    } catch (err) {
      next(err);
    }
  }
}

export const customerController = new CustomerController();
