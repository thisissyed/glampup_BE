import { pool } from "../config/database.js";
import { quotationRepository } from "../repositories/quotation.repository.js";
import { businessRepository } from "../repositories/business.repository.js";
import {
  ValidationError,
  NotFoundError,
  InvalidStateTransitionError,
  SlotConflictError,
} from "../utils/errors.js";
import { IssueQuotationInput } from "../validators/quotation.validator.js";

export interface QuotationIssuanceResult {
  bookingId: string;
  quotationRevisionId: string;
  revisionNumber: number;
  status: "awaiting_advance";
  quotedTotal: string;
  travelFee: string;
  advanceRequired: string;
  balanceDue: string;
  paymentDeadline: string;
  cancellationPolicySnapshot: string;
}

export class QuotationService {
  private readonly businessId = "00000000-0000-0000-0000-000000000001";

  async issueQuotation(
    bookingId: string,
    input: IssueQuotationInput
  ): Promise<QuotationIssuanceResult> {
    // 1. Deadline validation (must be in future)
    const paymentDeadline = new Date(input.paymentDeadline);
    if (isNaN(paymentDeadline.getTime())) {
      throw new ValidationError("Invalid payment deadline timestamp format.");
    }
    if (paymentDeadline.getTime() <= Date.now()) {
      throw new ValidationError("Payment deadline must be set in the future.");
    }

    // 2. Financial calculations using exact 2 decimal strings
    const totalNum = parseFloat(input.quotedTotal);
    const advanceNum = parseFloat(input.advanceRequired);
    const travelNum = parseFloat(input.travelFee);
    const balanceNum = totalNum - advanceNum;

    const quotedTotalStr = totalNum.toFixed(2);
    const advanceRequiredStr = advanceNum.toFixed(2);
    const travelFeeStr = travelNum.toFixed(2);
    const balanceDueStr = balanceNum.toFixed(2);

    // 3. Fallback cancellation policy snapshot from business settings if not provided
    let policySnapshot = input.cancellationPolicySnapshot;
    if (!policySnapshot) {
      const profile = await businessRepository.getPublicProfile(this.businessId);
      policySnapshot = profile.cancellationPolicy || "Advance payment is required for confirmation.";
    }

    // 4. Begin transactional quotation issuance & reservation lock
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      // A. Lock the booking row
      const bookingQuery = `
        SELECT *
        FROM bookings
        WHERE id = $1 AND business_id = $2
        FOR UPDATE;
      `;
      const { rows: bookingRows } = await client.query(bookingQuery, [bookingId, this.businessId]);

      if (bookingRows.length === 0) {
        throw new NotFoundError(`Booking with ID '${bookingId}' was not found.`);
      }

      const booking = bookingRows[0];

      // B. State validation: only 'requested' bookings can receive the first quotation
      if (booking.status !== "requested") {
        throw new InvalidStateTransitionError(
          `Cannot issue quotation for booking in '${booking.status}' status. Only 'requested' bookings can receive a quotation.`
        );
      }

      // C. Check availability slot containment & absence of unavailable slot overlap
      const slotOverlapQuery = `
        SELECT status
        FROM availability_slots
        WHERE business_id = $1
          AND starts_at < $3
          AND ends_at > $2;
      `;
      const { rows: slotRows } = await client.query(slotOverlapQuery, [
        this.businessId,
        booking.event_starts_at,
        booking.event_ends_at,
      ]);

      const hasUnavailableOverlap = slotRows.some((s) => s.status === "unavailable");
      if (hasUnavailableOverlap) {
        throw new SlotConflictError(
          "The booking time overlaps an unavailable calendar window configured by the artist."
        );
      }

      // D. Get next sequential revision number
      const revisionNumber = await quotationRepository.getNextRevisionNumber(client, bookingId);

      // E. Insert immutable quotation revision
      const revision = await quotationRepository.createRevision(client, {
        bookingId,
        revisionNumber,
        quotedTotal: quotedTotalStr,
        travelFee: travelFeeStr,
        advanceRequired: advanceRequiredStr,
        balanceDue: balanceDueStr,
        currency: booking.currency || "INR",
        paymentDeadline,
        cancellationPolicySnapshot: policySnapshot,
      });

      // F. Update booking current quotation snapshot & move status to 'awaiting_advance'
      // This step triggers the PostgreSQL GiST exclusion constraint (exclude_overlapping_active_bookings)
      const updateBookingQuery = `
        UPDATE bookings
        SET 
          status = 'awaiting_advance',
          quoted_total = $1,
          travel_fee = $2,
          advance_required = $3,
          balance_due = $4,
          cancellation_policy_snapshot = $5,
          current_quotation_revision_id = $6,
          updated_at = NOW()
        WHERE id = $7
        RETURNING *;
      `;

      await client.query(updateBookingQuery, [
        quotedTotalStr,
        travelFeeStr,
        advanceRequiredStr,
        balanceDueStr,
        policySnapshot,
        revision.id,
        bookingId,
      ]);

      await client.query("COMMIT");

      return {
        bookingId,
        quotationRevisionId: revision.id,
        revisionNumber,
        status: "awaiting_advance",
        quotedTotal: quotedTotalStr,
        travelFee: travelFeeStr,
        advanceRequired: advanceRequiredStr,
        balanceDue: balanceDueStr,
        paymentDeadline: paymentDeadline.toISOString(),
        cancellationPolicySnapshot: policySnapshot,
      };
    } catch (err: any) {
      await client.query("ROLLBACK");

      // Map PostgreSQL GiST exclusion violation code (23P01) to SlotConflictError
      if (err.code === "23P01" || err.constraint === "exclude_overlapping_active_bookings") {
        throw new SlotConflictError(
          "The selected appointment time is no longer available due to an active overlapping booking."
        );
      }

      throw err;
    } finally {
      client.release();
    }
  }
}

export const quotationService = new QuotationService();
