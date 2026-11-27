import { pool } from "../config/database.js";
import { bookingRepository } from "../repositories/booking.repository.js";
import { customerRepository } from "../repositories/customer.repository.js";
import { serviceRepository } from "../repositories/service.repository.js";
import { normalizePhoneE164 } from "../utils/phone.js";
import { generateBookingAccessToken, hashToken } from "../utils/tokens.js";
import { ValidationError, NotFoundError, UnauthenticatedError, InvalidStateTransitionError } from "../utils/errors.js";
import { CreateBookingInput } from "../validators/booking.validator.js";
import { BookingEntity, BookingStatus } from "../types/index.js";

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
    return booking;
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
}

export const bookingService = new BookingService();
