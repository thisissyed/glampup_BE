import { pool } from "../config/database.js";
import { bookingRepository } from "../repositories/booking.repository.js";
import { paymentRepository } from "../repositories/payment.repository.js";
import {
  ValidationError,
  NotFoundError,
  UnauthenticatedError,
  InvalidStateTransitionError,
  QuoteExpiredError,
} from "../utils/errors.js";
import { PaymentClaimInput } from "../validators/payment.validator.js";

export interface PaymentClaimResult {
  paymentId: string;
  paymentStatus: "submitted";
  bookingStatus: "payment_verification";
  message: string;
}

export class PaymentService {
  private readonly businessId = "00000000-0000-0000-0000-000000000001";

  async submitAdvancePaymentClaim(
    bookingId: string,
    accessToken: string,
    input: PaymentClaimInput
  ): Promise<PaymentClaimResult> {
    if (!accessToken) {
      throw new UnauthenticatedError("Valid booking access token is required.");
    }

    // 1. Verify access token
    const bookingAuth = await bookingRepository.verifyAccessToken(bookingId, accessToken);
    if (!bookingAuth) {
      throw new UnauthenticatedError("Invalid booking ID or access token.");
    }

    // 2. Validate claimed amount
    const claimedNum = parseFloat(input.claimedAmount);
    if (isNaN(claimedNum) || claimedNum <= 0) {
      throw new ValidationError("Claimed amount must be a positive number.");
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      // Lock booking row
      const bookingQuery = `
        SELECT b.*, qr.payment_deadline
        FROM bookings b
        LEFT JOIN quotation_revisions qr ON b.current_quotation_revision_id = qr.id
        WHERE b.id = $1 AND b.business_id = $2
        FOR UPDATE OF b;
      `;
      const { rows } = await client.query(bookingQuery, [bookingId, this.businessId]);
      if (rows.length === 0) {
        throw new NotFoundError(`Booking '${bookingId}' not found.`);
      }

      const booking = rows[0];

      // Booking must be awaiting_advance
      if (booking.status !== "awaiting_advance") {
        throw new InvalidStateTransitionError(
          `Cannot submit payment claim for booking in '${booking.status}' status. Booking must be 'awaiting_advance'.`
        );
      }

      // Check deadline
      if (!booking.payment_deadline || new Date(booking.payment_deadline).getTime() < Date.now()) {
        throw new QuoteExpiredError(
          "The quotation payment deadline has passed. A new quotation is required."
        );
      }

      // Check required advance
      const advanceRequiredNum = parseFloat(booking.advance_required || "0");
      if (claimedNum < advanceRequiredNum) {
        throw new ValidationError(
          `Claimed amount ₹${claimedNum} is less than required advance ₹${advanceRequiredNum}.`
        );
      }

      // Insert payment claim record
      const payment = await paymentRepository.createClaim(client, {
        bookingId,
        quotationRevisionId: input.quotationRevisionId || booking.current_quotation_revision_id,
        paymentPurpose: input.paymentPurpose,
        claimedAmount: claimedNum.toFixed(2),
        currency: booking.currency || "INR",
        paymentMethod: input.paymentMethod,
        transactionReference: input.transactionReference,
        proofUrl: input.proofUrl,
      });

      // Update booking to payment_verification (atomic)
      await client.query(
        `UPDATE bookings SET status = 'payment_verification', updated_at = NOW() WHERE id = $1;`,
        [bookingId]
      );

      await client.query("COMMIT");

      return {
        paymentId: payment.id,
        paymentStatus: "submitted",
        bookingStatus: "payment_verification",
        message: "Payment submitted for verification. Booking is not confirmed yet.",
      };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }
}

export const paymentService = new PaymentService();
