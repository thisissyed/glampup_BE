import pg from "pg";
import { pool } from "../config/database.js";
import { QuotationRevisionEntity } from "../types/index.js";

export interface CreateQuotationRevisionParams {
  bookingId: string;
  revisionNumber: number;
  quotedTotal: string;
  travelFee: string;
  advanceRequired: string;
  balanceDue: string;
  currency?: string;
  paymentDeadline: Date;
  cancellationPolicySnapshot: string;
}

export class QuotationRepository {
  async getNextRevisionNumber(client: pg.PoolClient | pg.Pool, bookingId: string): Promise<number> {
    const query = `
      SELECT COALESCE(MAX(revision_number), 0) + 1 AS next_rev
      FROM quotation_revisions
      WHERE booking_id = $1;
    `;
    const { rows } = await client.query(query, [bookingId]);
    return Number(rows[0].next_rev);
  }

  async createRevision(
    client: pg.PoolClient | pg.Pool,
    params: CreateQuotationRevisionParams
  ): Promise<QuotationRevisionEntity> {
    const query = `
      INSERT INTO quotation_revisions (
        booking_id,
        revision_number,
        quoted_total,
        travel_fee,
        advance_required,
        balance_due,
        currency,
        payment_deadline,
        cancellation_policy_snapshot
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *;
    `;

    const values = [
      params.bookingId,
      params.revisionNumber,
      params.quotedTotal,
      params.travelFee,
      params.advanceRequired,
      params.balanceDue,
      params.currency || "INR",
      params.paymentDeadline,
      params.cancellationPolicySnapshot,
    ];

    const { rows } = await client.query(query, values);
    return this.mapRow(rows[0]);
  }

  async findRevisionsByBookingId(bookingId: string): Promise<QuotationRevisionEntity[]> {
    const query = `
      SELECT *
      FROM quotation_revisions
      WHERE booking_id = $1
      ORDER BY revision_number ASC;
    `;
    const { rows } = await pool.query(query, [bookingId]);
    return rows.map(this.mapRow);
  }

  private mapRow(row: any): QuotationRevisionEntity {
    return {
      id: row.id,
      bookingId: row.booking_id,
      revisionNumber: Number(row.revision_number),
      quotedTotal: String(row.quoted_total),
      travelFee: String(row.travel_fee),
      advanceRequired: String(row.advance_required),
      balanceDue: String(row.balance_due),
      currency: row.currency || "INR",
      paymentDeadline: new Date(row.payment_deadline),
      cancellationPolicySnapshot: row.cancellation_policy_snapshot,
      createdAt: new Date(row.created_at),
    };
  }
}

export const quotationRepository = new QuotationRepository();
