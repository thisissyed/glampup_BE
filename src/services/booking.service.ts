import { pool } from "../config/database.js";
import { bookingRepository } from "../repositories/booking.repository.js";
import { customerRepository } from "../repositories/customer.repository.js";
import { serviceRepository } from "../repositories/service.repository.js";
import { quotationRepository } from "../repositories/quotation.repository.js";
import { normalizePhoneE164 } from "../utils/phone.js";
import { generateBookingAccessToken, hashToken } from "../utils/tokens.js";
import { ValidationError, NotFoundError, UnauthenticatedError, InvalidStateTransitionError } from "../utils/errors.js";
import { CreateBookingInput } from "../validators/booking.validator.js";
import { BookingEntity, BookingStatus } from "../types/index.js";
import { nodemailerAdapter } from "../integrations/email/nodemailer.adapter.js";
import { logger } from "../utils/logger.js";

export interface GuestBookingCreationResult {
  bookingId: string;
  bookingReference: string;
  status: "requested";
  message: string;
  accessToken: string;
}

export interface BookingPublicStatusResult {
  bookingId: string;
  status: string;
  serviceName: string;
  eventStartsAt: string;
  eventEndsAt: string;
  quotedTotal: string | null;
  advanceRequired: string | null;
  balanceDue: string | null;
  createdAt: string;
}

export class BookingService {
  private readonly businessId = "00000000-0000-0000-0000-000000000001";

  async createGuestBooking(input: CreateBookingInput): Promise<GuestBookingCreationResult> {
    // 1. Validate event start time is in the future
    const eventStartsAt = new Date(input.eventStartsAt);
    if (isNaN(eventStartsAt.getTime())) {
      throw new ValidationError("Invalid event start date format.");
    }
    if (eventStartsAt.getTime() <= Date.now()) {
      throw new ValidationError("Event date and time must be in the future.");
    }

    // 2. Normalize customer phone number to E.164
    const phoneE164 = normalizePhoneE164(input.customer.phone);

    // 3. Verify active service and grab snapshots
    const service = await serviceRepository.findActiveServiceById(input.serviceId, this.businessId);
    if (!service) {
      throw new NotFoundError("The selected service is not available or inactive.");
    }

    // 4. Calculate event end time based on duration
    const eventEndsAt = new Date(eventStartsAt.getTime() + service.durationMinutes * 60 * 1000);

    // 5. Generate high-entropy access token
    const accessToken = generateBookingAccessToken();
    const accessTokenHash = hashToken(accessToken);

    // 6. Execute atomic transaction (Customer find/create + Booking insert)
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      // Atomically find or create customer
      const customer = await customerRepository.findOrCreate(client, {
        businessId: this.businessId,
        fullName: input.customer.fullName,
        phoneE164,
        email: input.customer.email || null,
      });

      // Insert booking record
      const booking = await bookingRepository.createBooking(client, {
        businessId: this.businessId,
        customerId: customer.id,
        serviceId: service.id,
        eventStartsAt,
        eventEndsAt,
        eventAddress: input.eventAddress,
        peopleCount: input.peopleCount,
        customerNotes: input.customerNotes || null,
        serviceNameSnapshot: service.name,
        serviceDurationMinutesSnapshot: service.durationMinutes,
        prepBufferMinutesSnapshot: service.prepBufferMinutes,
        travelBufferMinutesSnapshot: 30, // Default 30 min travel buffer
        cleanupBufferMinutesSnapshot: service.cleanupBufferMinutes,
        accessTokenHash,
      });

      await client.query("COMMIT");

      const bookingReference = `GLM-${booking.id.slice(0, 8).toUpperCase()}`;

      logger.info(
        {
          bookingId: booking.id,
          bookingReference,
          customerName: customer.fullName,
          phone: phoneE164,
          serviceName: service.name,
          eventDate: eventStartsAt.toISOString(),
        },
        `[BOOKING] New booking created successfully: ${bookingReference}`
      );

      // Asynchronously dispatch admin email notification
      nodemailerAdapter
        .sendAdminNewBookingNotification({
          bookingId: booking.id,
          bookingReference,
          customerName: customer.fullName,
          customerPhone: phoneE164,
          customerEmail: customer.email,
          serviceName: service.name,
          eventStartsAt,
          eventAddress: input.eventAddress,
          peopleCount: input.peopleCount,
          customerNotes: input.customerNotes,
        })
        .catch((err) => {
          logger.error(
            { err, bookingId: booking.id, bookingReference },
            "[EMAIL] Error in background admin new booking notification dispatch"
          );
        });

      return {
        bookingId: booking.id,
        bookingReference,
        status: "requested",
        message: "Request received. Your booking is not confirmed yet. The artist will review it and send a quotation.",
        accessToken,
      };
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }

  async listBookingsForAdmin(params: {
    status?: BookingStatus;
    from?: string;
    to?: string;
    page?: number;
    limit?: number;
  }): Promise<{ bookings: any[]; total: number; page: number; limit: number }> {
    const fromDate = params.from ? new Date(params.from) : undefined;
    const toDate = params.to ? new Date(params.to) : undefined;
    const page = params.page || 1;
    const limit = params.limit || 20;

    const result = await bookingRepository.listBookings({
      businessId: this.businessId,
      status: params.status,
      fromDate,
      toDate,
      page,
      limit,
    });

    return {
      bookings: result.bookings,
      total: result.total,
      page,
      limit,
    };
  }

  async getBookingDetailsForAdmin(bookingId: string): Promise<any> {
    const booking = await bookingRepository.getBookingWithDetails(bookingId, this.businessId);
    if (!booking) {
      throw new NotFoundError(`Booking with ID '${bookingId}' not found.`);
    }

    const quoteHistory = await quotationRepository.findRevisionsByBookingId(booking.id);
    const { rows: paymentRows } = await pool.query(
      "SELECT * FROM payments WHERE booking_id = $1 ORDER BY created_at DESC",
      [booking.id]
    );

    const payments = paymentRows.map((r: any) => ({
      id: r.id,
      status: r.status,
      claimedAmount: r.claimed_amount ? String(r.claimed_amount) : null,
      verifiedAmount: r.verified_amount ? String(r.verified_amount) : null,
      currency: r.currency || "INR",
      method: r.payment_method,
      transactionReference: r.transaction_reference,
      submittedAt: r.submitted_at ? new Date(r.submitted_at).toISOString() : null,
      verifiedAt: r.verified_at ? new Date(r.verified_at).toISOString() : null,
      verificationNotes: r.verification_notes,
    }));

    const availableActions: string[] = [];
    if (booking.status === "requested") availableActions.push("issue_quote", "reject");
    if (booking.status === "awaiting_advance") availableActions.push("reissue_quote", "cancel");
    if (booking.status === "payment_verification") availableActions.push("verify_payment", "reject_payment");
    if (booking.status === "confirmed") availableActions.push("complete", "cancel");

    return {
      ...booking,
      reference: `GLM-${booking.id.slice(0, 8).toUpperCase()}`,
      serviceName: booking.serviceNameSnapshot || booking.service?.name,
      eventStart: booking.eventStartsAt instanceof Date ? booking.eventStartsAt.toISOString() : booking.eventStartsAt,
      quoteHistory: quoteHistory.map((q) => ({
        id: q.id,
        revisionNumber: q.revisionNumber,
        quotedTotal: q.quotedTotal,
        travelFee: q.travelFee,
        advanceRequired: q.advanceRequired,
        balanceDue: q.balanceDue,
        currency: q.currency,
        paymentDeadline: q.paymentDeadline instanceof Date ? q.paymentDeadline.toISOString() : q.paymentDeadline,
        cancellationPolicy: q.cancellationPolicySnapshot,
        createdAt: q.createdAt instanceof Date ? q.createdAt.toISOString() : q.createdAt,
      })),
      payments,
      availableActions,
    };
  }

  async rejectBooking(bookingId: string, reason?: string): Promise<BookingEntity> {
    const booking = await bookingRepository.findById(bookingId, this.businessId);
    if (!booking) {
      throw new NotFoundError(`Booking with ID '${bookingId}' not found.`);
    }

    if (booking.status !== "requested") {
      throw new InvalidStateTransitionError(
        `Cannot reject booking in '${booking.status}' status. Only 'requested' bookings can be rejected.`
      );
    }

    return bookingRepository.updateStatus(pool, bookingId, "rejected");
  }

  async completeBooking(bookingId: string): Promise<BookingEntity> {
    const booking = await bookingRepository.findById(bookingId, this.businessId);
    if (!booking) {
      throw new NotFoundError(`Booking with ID '${bookingId}' not found.`);
    }

    if (booking.status !== "confirmed") {
      throw new InvalidStateTransitionError(
        `Cannot complete booking in '${booking.status}' status. Only 'confirmed' bookings can be completed.`
      );
    }

    return bookingRepository.updateStatus(pool, bookingId, "completed", "completed_at");
  }

  async cancelBooking(bookingId: string, reason?: string): Promise<BookingEntity> {
    const booking = await bookingRepository.findById(bookingId, this.businessId);
    if (!booking) {
      throw new NotFoundError(`Booking with ID '${bookingId}' not found.`);
    }

    const terminalStates: BookingStatus[] = ["completed", "cancelled", "rejected", "expired"];
    if (terminalStates.includes(booking.status)) {
      throw new InvalidStateTransitionError(
        `Cannot cancel booking in terminal status '${booking.status}'.`
      );
    }

    return bookingRepository.updateStatus(pool, bookingId, "cancelled", "cancelled_at");
  }

  async getBookingStatus(bookingId: string, accessToken: string): Promise<BookingPublicStatusResult> {
    if (!accessToken) {
      throw new UnauthenticatedError("Valid booking access token is required.");
    }

    const booking = await bookingRepository.verifyAccessToken(bookingId, accessToken);
    if (!booking) {
      throw new UnauthenticatedError("Invalid booking ID or access token.");
    }

    return {
      bookingId: booking.id,
      status: booking.status,
      serviceName: booking.serviceNameSnapshot,
      eventStartsAt: booking.eventStartsAt.toISOString(),
      eventEndsAt: booking.eventEndsAt.toISOString(),
      quotedTotal: booking.quotedTotal,
      advanceRequired: booking.advanceRequired,
      balanceDue: booking.balanceDue,
      createdAt: booking.createdAt.toISOString(),
    };
  }

  async requestBookingAccess(reference: string, phone: string): Promise<{
    bookingId: string;
    bookingReference: string;
    accessToken: string;
    status: string;
  }> {
    const phoneE164 = normalizePhoneE164(phone);
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reference);
    const whereRef = isUuid ? "b.id = $1" : "('GLM-' || UPPER(SUBSTRING(b.id::text, 1, 8))) = UPPER($1)";

    const query = `
      SELECT b.id, b.status, c.phone_e164
      FROM bookings b
      JOIN customers c ON b.customer_id = c.id
      WHERE ${whereRef} AND b.business_id = $2
      LIMIT 1;
    `;

    const { rows } = await pool.query(query, [reference, this.businessId]);
    if (rows.length === 0 || rows[0].phone_e164 !== phoneE164) {
      throw new NotFoundError("No matching booking found for the provided reference and phone number.");
    }

    const bookingId = rows[0].id;
    const token = generateBookingAccessToken();
    const tokenHash = hashToken(token);
    await pool.query("UPDATE bookings SET access_token_hash = $1 WHERE id = $2", [tokenHash, bookingId]);

    return {
      bookingId,
      bookingReference: `GLM-${bookingId.slice(0, 8).toUpperCase()}`,
      accessToken: token,
      status: rows[0].status,
    };
  }

  async getDashboardOverview(): Promise<{
    metrics: {
      pendingRequests: number;
      quotesAwaitingPayment: number;
      upcomingConfirmed: number;
      totalVerifiedRevenue: string;
    };
    recentRequests: any[];
    upcomingBookings: any[];
  }> {
    const businessId = this.businessId;

    const pendingRes = await pool.query(
      "SELECT count(*)::int as count FROM bookings WHERE business_id = $1 AND status = 'requested'",
      [businessId]
    );
    const pendingRequests = pendingRes.rows[0]?.count || 0;

    const quotesRes = await pool.query(
      "SELECT count(*)::int as count FROM bookings WHERE business_id = $1 AND status = 'awaiting_advance'",
      [businessId]
    );
    const quotesAwaitingPayment = quotesRes.rows[0]?.count || 0;

    const confirmedRes = await pool.query(
      "SELECT count(*)::int as count FROM bookings WHERE business_id = $1 AND status = 'confirmed' AND event_starts_at >= NOW()",
      [businessId]
    );
    const upcomingConfirmed = confirmedRes.rows[0]?.count || 0;

    const revenueRes = await pool.query(
      "SELECT COALESCE(SUM(p.verified_amount), 0) as total FROM payments p JOIN bookings b ON p.booking_id = b.id WHERE b.business_id = $1 AND p.status = 'verified'",
      [businessId]
    );
    const totalRevNum = parseFloat(revenueRes.rows[0]?.total || "0");
    const totalVerifiedRevenue = `₹${totalRevNum.toLocaleString("en-IN")}`;

    const recentRes = await pool.query(
      `SELECT b.*, c.full_name as customer_name, c.phone_e164 as customer_phone, s.name as current_service_name
       FROM bookings b
       JOIN customers c ON b.customer_id = c.id
       JOIN services s ON b.service_id = s.id
       WHERE b.business_id = $1 AND b.status = 'requested'
       ORDER BY b.created_at DESC
       LIMIT 5`,
      [businessId]
    );

    const upcomingRes = await pool.query(
      `SELECT b.*, c.full_name as customer_name, c.phone_e164 as customer_phone, s.name as current_service_name
       FROM bookings b
       JOIN customers c ON b.customer_id = c.id
       JOIN services s ON b.service_id = s.id
       WHERE b.business_id = $1 AND b.status IN ('confirmed', 'payment_verification', 'awaiting_advance') AND b.event_starts_at >= NOW()
       ORDER BY b.event_starts_at ASC
       LIMIT 5`,
      [businessId]
    );

    const mapBookingToView = (r: any) => ({
      id: r.id,
      reference: `GLM-${r.id.slice(0, 8).toUpperCase()}`,
      status: r.status,
      serviceName: r.service_name_snapshot || r.current_service_name,
      eventStart: r.event_starts_at instanceof Date ? r.event_starts_at.toISOString() : r.event_starts_at,
      eventAddress: r.event_address,
      peopleCount: Number(r.people_count),
      currentQuotation: r.quoted_total ? {
        id: r.current_quotation_revision_id || `q-${r.id}`,
        revisionNumber: 1,
        quotedTotal: String(r.quoted_total),
        travelFee: String(r.travel_fee || "0.00"),
        advanceRequired: String(r.advance_required || "0.00"),
        balanceDue: String(r.balance_due || "0.00"),
        currency: r.currency || "INR",
        paymentDeadline: r.event_starts_at instanceof Date ? r.event_starts_at.toISOString() : r.event_starts_at,
        cancellationPolicy: r.cancellation_policy_snapshot || null,
        createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at,
      } : null,
      paymentSummary: null,
      customer: {
        fullName: r.customer_name,
        phone: r.customer_phone,
      },
    });

    return {
      metrics: {
        pendingRequests,
        quotesAwaitingPayment,
        upcomingConfirmed,
        totalVerifiedRevenue,
      },
      recentRequests: recentRes.rows.map(mapBookingToView),
      upcomingBookings: upcomingRes.rows.map(mapBookingToView),
    };
  }
}

export const bookingService = new BookingService();
