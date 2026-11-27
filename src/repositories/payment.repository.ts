import pg from "pg";
import { pool } from "../config/database.js";
import { PaymentEntity, PaymentStatus, PaymentMethod, PaymentPurpose } from "../types/index.js";

export interface CreatePaymentParams {
  bookingId: string;
  quotationRevisionId?: string | null;
  paymentPurpose: PaymentPurpose;
  claimedAmount: string;
  currency?: string;
  paymentMethod: PaymentMethod;
  transactionReference?: string | null;
  proofUrl?: string | null;
}

export class PaymentRepository {
  async createClaim(
    client: pg.PoolClient | pg.Pool,
    params: CreatePaymentParams
  ): Promise<PaymentEntity> {
    const query = `
      INSERT INTO payments (
        booking_id,
        quotation_revision_id,
        payment_purpose,
        claimed_amount,
        currency,
        payment_method,
        status,
        transaction_reference,
        proof_url,
        submitted_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, 'submitted', $7, $8, NOW())
      RETURNING *;
    `;

    const values = [
      params.bookingId,
      params.quotationRevisionId || null,
      params.paymentPurpose,
      params.claimedAmount,
      params.currency || "INR",
      params.paymentMethod,
      params.transactionReference || null,
      params.proofUrl || null,
    ];

    const { rows } = await client.query(query, values);
    return this.mapRow(rows[0]);
  }

  async findById(paymentId: string): Promise<PaymentEntity | null> {
    const query = `
      SELECT *
      FROM payments
      WHERE id = $1
      LIMIT 1;
    `;
    const { rows } = await pool.query(query, [paymentId]);
    if (rows.length === 0) return null;
    return this.mapRow(rows[0]);
  }

  async findByIdWithLock(client: pg.PoolClient, paymentId: string): Promise<PaymentEntity | null> {
    const query = `
      SELECT *
      FROM payments
      WHERE id = $1
      FOR UPDATE;
    `;
    const { rows } = await client.query(query, [paymentId]);
    if (rows.length === 0) return null;
    return this.mapRow(rows[0]);
  }

  async listPayments(params: {
    status?: PaymentStatus;
    page?: number;
    limit?: number;
  }): Promise<{ payments: any[]; total: number }> {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 20));
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const values: any[] = [];
    let idx = 1;

    if (params.status) {
      conditions.push(`p.status = $${idx++}`);
      values.push(params.status);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const countQuery = `SELECT count(*)::int as total FROM payments p ${whereClause};`;
    const countRes = await pool.query(countQuery, values);
    const total = countRes.rows[0]?.total || 0;

    const dataQuery = `
      SELECT 
        p.*,
        b.event_starts_at,
        b.service_name_snapshot,
        c.full_name as customer_name,
        c.phone_e164 as customer_phone
      FROM payments p
      JOIN bookings b ON p.booking_id = b.id
      JOIN customers c ON b.customer_id = c.id
      ${whereClause}
      ORDER BY p.submitted_at DESC NULLS LAST, p.created_at DESC
      LIMIT $${idx++} OFFSET $${idx++};
    `;

    values.push(limit, offset);
    const { rows } = await pool.query(dataQuery, values);

    return {
      payments: rows.map((r) => ({
        ...this.mapRow(r),
        booking: {
          eventStartsAt: r.event_starts_at,
          serviceName: r.service_name_snapshot,
        },
        customer: {
          fullName: r.customer_name,
          phone: r.customer_phone,
        },
      })),
      total,
    };
  }

  async markVerified(
    client: pg.PoolClient | pg.Pool,
    paymentId: string,
    verifiedAmount: string,
    verificationNotes?: string | null
  ): Promise<PaymentEntity> {
    const query = `
      UPDATE payments
      SET 
        status = 'verified',
        verified_amount = $1,
        verified_at = NOW(),
        verification_notes = $2,
        updated_at = NOW()
      WHERE id = $3
      RETURNING *;
    `;
    const { rows } = await client.query(query, [verifiedAmount, verificationNotes || null, paymentId]);
    return this.mapRow(rows[0]);
  }

  async markRejected(
    client: pg.PoolClient | pg.Pool,
    paymentId: string,
    verificationNotes: string
  ): Promise<PaymentEntity> {
    const query = `
      UPDATE payments
      SET 
        status = 'rejected',
        verification_notes = $1,
        updated_at = NOW()
      WHERE id = $2
      RETURNING *;
    `;
    const { rows } = await client.query(query, [verificationNotes, paymentId]);
    return this.mapRow(rows[0]);
  }

  private mapRow(row: any): PaymentEntity {
    return {
      id: row.id,
      bookingId: row.booking_id,
      quotationRevisionId: row.quotation_revision_id,
      paymentPurpose: row.payment_purpose,
      claimedAmount: row.claimed_amount ? String(row.claimed_amount) : null,
      verifiedAmount: row.verified_amount ? String(row.verified_amount) : null,
      currency: row.currency || "INR",
      paymentMethod: row.payment_method,
      status: row.status,
      transactionReference: row.transaction_reference,
      proofUrl: row.proof_url,
      submittedAt: row.submitted_at ? new Date(row.submitted_at) : null,
      verifiedAt: row.verified_at ? new Date(row.verified_at) : null,
      verificationNotes: row.verification_notes,
      gatewayPaymentId: row.gateway_payment_id,
      gatewayOrderId: row.gateway_order_id,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }
}

export const paymentRepository = new PaymentRepository();
