import pg from "pg";
import { pool } from "../config/database.js";
import { BookingEntity, BookingStatus } from "../types/index.js";
import { verifyToken } from "../utils/tokens.js";

export interface CreateBookingRepositoryParams {
  businessId: string;
  customerId: string;
  serviceId: string;
  eventStartsAt: Date;
  eventEndsAt: Date;
  eventAddress: string;
  peopleCount: number;
  customerNotes?: string | null;
  serviceNameSnapshot: string;
  serviceDurationMinutesSnapshot: number;
  prepBufferMinutesSnapshot: number;
  travelBufferMinutesSnapshot: number;
  cleanupBufferMinutesSnapshot: number;
  accessTokenHash: string;
}

export class BookingRepository {
  async createBooking(
    client: pg.PoolClient | pg.Pool,
    params: CreateBookingRepositoryParams
  ): Promise<BookingEntity> {
    const query = `
      INSERT INTO bookings (
        business_id,
        customer_id,
        service_id,
        status,
        event_starts_at,
        event_ends_at,
        event_address,
        people_count,
        customer_notes,
        service_name_snapshot,
        service_duration_minutes_snapshot,
        prep_buffer_minutes_snapshot,
        travel_buffer_minutes_snapshot,
        cleanup_buffer_minutes_snapshot,
        access_token_hash
      )
      VALUES (
        $1, $2, $3, 'requested', $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14
      )
      RETURNING *;
    `;

    const values = [
      params.businessId,
      params.customerId,
      params.serviceId,
      params.eventStartsAt,
      params.eventEndsAt,
      params.eventAddress,
      params.peopleCount,
      params.customerNotes || null,
      params.serviceNameSnapshot,
      params.serviceDurationMinutesSnapshot,
      params.prepBufferMinutesSnapshot,
      params.travelBufferMinutesSnapshot,
      params.cleanupBufferMinutesSnapshot,
      params.accessTokenHash,
    ];

    const { rows } = await client.query(query, values);
    return this.mapRow(rows[0]);
  }

  async listBookings(
    params: {
      businessId?: string;
      status?: BookingStatus;
      fromDate?: Date;
      toDate?: Date;
      page?: number;
      limit?: number;
    }
  ): Promise<{ bookings: any[]; total: number }> {
    const businessId = params.businessId || "00000000-0000-0000-0000-000000000001";
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 20));
    const offset = (page - 1) * limit;

    const conditions: string[] = ["b.business_id = $1"];
    const values: any[] = [businessId];
    let idx = 2;

    if (params.status) {
      conditions.push(`b.status = $${idx++}`);
      values.push(params.status);
    }

    if (params.fromDate) {
      conditions.push(`b.event_starts_at >= $${idx++}`);
      values.push(params.fromDate);
    }

    if (params.toDate) {
      conditions.push(`b.event_starts_at <= $${idx++}`);
      values.push(params.toDate);
    }

    const whereClause = conditions.join(" AND ");

    // Count query
    const countQuery = `SELECT count(*)::int as total FROM bookings b WHERE ${whereClause};`;
    const countResult = await pool.query(countQuery, values);
    const total = countResult.rows[0]?.total || 0;

    // Data query
    const dataQuery = `
      SELECT 
        b.*,
        c.full_name as customer_name,
        c.phone_e164 as customer_phone,
        c.email as customer_email,
        c.internal_notes as customer_internal_notes,
        s.name as current_service_name
      FROM bookings b
      JOIN customers c ON b.customer_id = c.id
      JOIN services s ON b.service_id = s.id
      WHERE ${whereClause}
      ORDER BY b.event_starts_at ASC, b.created_at DESC
      LIMIT $${idx++} OFFSET $${idx++};
    `;

    values.push(limit, offset);
    const { rows } = await pool.query(dataQuery, values);

    return {
      bookings: rows.map((r) => ({
        ...this.mapRow(r),
        customer: {
          fullName: r.customer_name,
          phone: r.customer_phone,
          email: r.customer_email,
          internalNotes: r.customer_internal_notes,
        },
      })),
      total,
    };
  }

  async getBookingWithDetails(
    bookingId: string,
    businessId = "00000000-0000-0000-0000-000000000001"
  ): Promise<any | null> {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(bookingId);
    const whereCondition = isUuid ? "b.id = $1" : "('GLM-' || UPPER(SUBSTRING(b.id::text, 1, 8))) = UPPER($1)";

    const query = `
      SELECT 
        b.*,
        c.full_name as customer_name,
        c.phone_e164 as customer_phone,
        c.email as customer_email,
        c.internal_notes as customer_internal_notes,
        s.name as current_service_name,
        s.description as service_description
      FROM bookings b
      JOIN customers c ON b.customer_id = c.id
      JOIN services s ON b.service_id = s.id
      WHERE ${whereCondition} AND b.business_id = $2
      LIMIT 1;
    `;

    const { rows } = await pool.query(query, [bookingId, businessId]);
    if (rows.length === 0) return null;

    const r = rows[0];
    return {
      ...this.mapRow(r),
      customer: {
        id: r.customer_id,
        fullName: r.customer_name,
        phone: r.customer_phone,
        email: r.customer_email,
        internalNotes: r.customer_internal_notes,
      },
      service: {
        id: r.service_id,
        name: r.current_service_name,
        description: r.service_description,
      },
    };
  }

  async findById(
    bookingId: string,
    businessId = "00000000-0000-0000-0000-000000000001"
  ): Promise<BookingEntity | null> {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(bookingId);
    const query = isUuid
      ? `SELECT * FROM bookings WHERE id = $1 AND business_id = $2 LIMIT 1;`
      : `SELECT * FROM bookings WHERE ('GLM-' || UPPER(SUBSTRING(id::text, 1, 8))) = UPPER($1) AND business_id = $2 LIMIT 1;`;

    const { rows } = await pool.query(query, [bookingId, businessId]);
    if (rows.length === 0) return null;
    return this.mapRow(rows[0]);
  }

  async verifyAccessToken(bookingId: string, token: string): Promise<BookingEntity | null> {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(bookingId);
    const query = isUuid
      ? `SELECT * FROM bookings WHERE id = $1 LIMIT 1;`
      : `SELECT * FROM bookings WHERE ('GLM-' || UPPER(SUBSTRING(id::text, 1, 8))) = UPPER($1) LIMIT 1;`;

    const { rows } = await pool.query(query, [bookingId]);
    if (rows.length === 0) return null;

    const row = rows[0];
    if (!row.access_token_hash) return null;

    const isValid = verifyToken(token, row.access_token_hash);
    if (!isValid) return null;

    return this.mapRow(row);
  }

  async updateStatus(
    client: pg.PoolClient | pg.Pool,
    bookingId: string,
    status: BookingStatus,
    timestampField?: "confirmed_at" | "completed_at" | "cancelled_at"
  ): Promise<BookingEntity> {
    let query = `
      UPDATE bookings
      SET status = $1, updated_at = NOW()
    `;

    const values: any[] = [status, bookingId];

    if (timestampField) {
      query += `, ${timestampField} = NOW()`;
    }

    query += ` WHERE id = $2 RETURNING *;`;

    const { rows } = await client.query(query, values);
    return this.mapRow(rows[0]);
  }

  private mapRow(row: any): BookingEntity {
    return {
      id: row.id,
      businessId: row.business_id,
      customerId: row.customer_id,
      serviceId: row.service_id,
      status: row.status,
      eventStartsAt: new Date(row.event_starts_at),
      eventEndsAt: new Date(row.event_ends_at),
      eventAddress: row.event_address,
      peopleCount: Number(row.people_count),
      customerNotes: row.customer_notes,
      serviceNameSnapshot: row.service_name_snapshot,
      serviceDurationMinutesSnapshot: Number(row.service_duration_minutes_snapshot),
      prepBufferMinutesSnapshot: Number(row.prep_buffer_minutes_snapshot),
      travelBufferMinutesSnapshot: Number(row.travel_buffer_minutes_snapshot),
      cleanupBufferMinutesSnapshot: Number(row.cleanup_buffer_minutes_snapshot),
      quotedTotal: row.quoted_total ? String(row.quoted_total) : null,
      travelFee: row.travel_fee ? String(row.travel_fee) : null,
      advanceRequired: row.advance_required ? String(row.advance_required) : null,
      balanceDue: row.balance_due ? String(row.balance_due) : null,
      currency: row.currency || "INR",
      cancellationPolicySnapshot: row.cancellation_policy_snapshot,
      currentQuotationRevisionId: row.current_quotation_revision_id,
      accessTokenHash: row.access_token_hash,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
      confirmedAt: row.confirmed_at ? new Date(row.confirmed_at) : null,
      completedAt: row.completed_at ? new Date(row.completed_at) : null,
      cancelledAt: row.cancelled_at ? new Date(row.cancelled_at) : null,
    };
  }
}

export const bookingRepository = new BookingRepository();
