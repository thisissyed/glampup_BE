import { pool } from "../config/database.js";
import { logger } from "../utils/logger.js";

export interface ExpiryJobResult {
  expiredCount: number;
  expiredBookingIds: string[];
}

export class QuotationExpiryService {
  async expireOverdueQuotations(): Promise<ExpiryJobResult> {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      // 1. Select eligible bookings with row-level locks
      // Strictly targets 'awaiting_advance' whose active quote deadline has passed.
      // Bookings in 'payment_verification' are preserved.
      const query = `
        SELECT b.id, b.status, qr.payment_deadline
        FROM bookings b
        JOIN quotation_revisions qr ON b.current_quotation_revision_id = qr.id
        WHERE b.status = 'awaiting_advance'
          AND qr.payment_deadline < NOW()
        FOR UPDATE OF b SKIP LOCKED;
      `;

      const { rows } = await client.query(query);
      const expiredBookingIds: string[] = [];

      for (const row of rows) {
        await client.query(
          `
          UPDATE bookings
          SET status = 'expired', updated_at = NOW()
          WHERE id = $1;
          `,
          [row.id]
        );
        expiredBookingIds.push(row.id);
      }

      await client.query("COMMIT");

      if (expiredBookingIds.length > 0) {
        logger.info(
          { count: expiredBookingIds.length, ids: expiredBookingIds },
          "Overdue quotation bookings successfully expired, releasing reserved calendar slots."
        );
      }

      return {
        expiredCount: expiredBookingIds.length,
        expiredBookingIds,
      };
    } catch (err) {
      await client.query("ROLLBACK");
      logger.error({ err }, "Error running quotation expiry job");
      throw err;
    } finally {
      client.release();
    }
  }
}

export const quotationExpiryService = new QuotationExpiryService();
