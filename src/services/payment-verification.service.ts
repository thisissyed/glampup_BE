import { pool } from "../config/database.js";
import { paymentRepository } from "../repositories/payment.repository.js";
import {
  ValidationError,
  NotFoundError,
  InvalidStateTransitionError,
} from "../utils/errors.js";
import { VerifyPaymentInput, RejectPaymentInput } from "../validators/payment.validator.js";

export interface PaymentVerificationResult {
  paymentId: string;
  paymentStatus: "verified";
  bookingId: string;
  bookingStatus: "confirmed";
  confirmedAt: string;
}

export interface PaymentRejectionResult {
  paymentId: string;
  paymentStatus: "rejected";
  bookingId: string;
  bookingStatus: "awaiting_advance" | "expired";
}

export class PaymentVerificationService {
  async verifyAdvancePayment(
    paymentId: string,
    input: VerifyPaymentInput
  ): Promise<PaymentVerificationResult> {
    const verifiedNum = parseFloat(input.verifiedAmount);
    if (isNaN(verifiedNum) || verifiedNum <= 0) {
      throw new ValidationError("Verified amount must be a positive number.");
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      // 1. Lock payment row
      const payment = await paymentRepository.findByIdWithLock(client, paymentId);
      if (!payment) {
        throw new NotFoundError(`Payment record '${paymentId}' not found.`);
      }

      if (payment.status !== "submitted") {
        throw new InvalidStateTransitionError(
          `Cannot verify payment in '${payment.status}' status. Only 'submitted' claims can be verified.`
        );
      }

      // 2. Lock associated booking row
      const bookingQuery = `
        SELECT *
        FROM bookings
        WHERE id = $1
        FOR UPDATE;
      `;
      const { rows: bookingRows } = await client.query(bookingQuery, [payment.bookingId]);
      if (bookingRows.length === 0) {
        throw new NotFoundError(`Associated booking '${payment.bookingId}' not found.`);
      }

      const booking = bookingRows[0];

      if (booking.status !== "payment_verification") {
        throw new InvalidStateTransitionError(
          `Booking is in '${booking.status}' status. Expected 'payment_verification'.`
        );
      }

      // 3. Verify that amount meets required advance
      const advanceRequiredNum = parseFloat(booking.advance_required || "0");
      if (verifiedNum < advanceRequiredNum) {
        throw new ValidationError(
          `Verified amount ₹${verifiedNum} does not satisfy the required advance ₹${advanceRequiredNum}.`
        );
      }

      // 4. Update payment to verified
      await paymentRepository.markVerified(
        client,
        paymentId,
        verifiedNum.toFixed(2),
        input.verificationNotes
      );

      // 5. Update booking to confirmed atomically
      const now = new Date();
      await client.query(
        `
        UPDATE bookings
        SET status = 'confirmed', confirmed_at = $1, updated_at = NOW()
        WHERE id = $2;
        `,
        [now, booking.id]
      );

      await client.query("COMMIT");

      return {
        paymentId,
        paymentStatus: "verified",
        bookingId: booking.id,
        bookingStatus: "confirmed",
        confirmedAt: now.toISOString(),
      };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }

  async rejectPaymentClaim(
    paymentId: string,
    input: RejectPaymentInput
  ): Promise<PaymentRejectionResult> {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const payment = await paymentRepository.findByIdWithLock(client, paymentId);
      if (!payment) {
        throw new NotFoundError(`Payment record '${paymentId}' not found.`);
      }

      if (payment.status !== "submitted") {
        throw new InvalidStateTransitionError(
          `Cannot reject payment in '${payment.status}' status. Only 'submitted' claims can be rejected.`
        );
      }

      // Lock associated booking and check quote deadline
      const bookingQuery = `
        SELECT b.*, qr.payment_deadline
        FROM bookings b
        LEFT JOIN quotation_revisions qr ON b.current_quotation_revision_id = qr.id
        WHERE b.id = $1
        FOR UPDATE OF b;
      `;
      const { rows: bookingRows } = await client.query(bookingQuery, [payment.bookingId]);
      const booking = bookingRows[0];

      // Mark payment rejected
      await paymentRepository.markRejected(client, paymentId, input.reason);

      // Determine next booking status based on quote deadline
      let nextStatus: "awaiting_advance" | "expired" = "awaiting_advance";
      if (booking.payment_deadline && new Date(booking.payment_deadline).getTime() < Date.now()) {
        nextStatus = "expired";
      }

      await client.query(
        `UPDATE bookings SET status = $1, updated_at = NOW() WHERE id = $2;`,
        [nextStatus, booking.id]
      );

      await client.query("COMMIT");

      return {
        paymentId,
        paymentStatus: "rejected",
        bookingId: booking.id,
        bookingStatus: nextStatus,
      };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }
}

export const paymentVerificationService = new PaymentVerificationService();
