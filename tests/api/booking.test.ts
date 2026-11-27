import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { app } from "../../src/app.js";
import { bookingService } from "../../src/services/booking.service.js";

describe("Guest Booking API Endpoints (/api/v1/bookings)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe("POST /api/v1/bookings", () => {
    it("should accept valid guest booking and return 201 with access token", async () => {
      const mockResult = {
        bookingId: "b0000000-0000-0000-0000-000000000001",
        bookingReference: "GLM-B0000000",
        status: "requested" as const,
        message: "Request received. Your booking is not confirmed yet.",
        accessToken: "mocked-random-high-entropy-token-123456789",
      };

      vi.spyOn(bookingService, "createGuestBooking").mockResolvedValueOnce(mockResult);

      const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

      const res = await request(app)
        .post("/api/v1/bookings")
        .send({
          serviceId: "11111111-1111-1111-1111-111111111111",
          eventStartsAt: futureDate,
          customer: {
            fullName: "Ananya Sharma",
            phone: "+919876543210",
            email: "ananya@example.com",
          },
          eventAddress: "Flat 402, Sunshine Apts, Indiranagar, Bengaluru",
          peopleCount: 1,
          customerNotes: "Bridal event on Sunday morning",
        });

      expect(res.status).toBe(201);
      expect(res.body.data.status).toBe("requested");
      expect(res.body.data.bookingReference).toBe("GLM-B0000000");
      expect(res.body.data.accessToken).toBe("mocked-random-high-entropy-token-123456789");
    });

    it("should reject request when required fields are missing", async () => {
      const res = await request(app)
        .post("/api/v1/bookings")
        .send({
          // missing serviceId, eventStartsAt, etc.
          customer: {
            fullName: "A",
          },
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });
  });

  describe("GET /api/v1/bookings/:bookingId/status", () => {
    it("should return booking status with valid Bearer token", async () => {
      vi.spyOn(bookingService, "getBookingStatus").mockResolvedValueOnce({
        bookingId: "b0000000-0000-0000-0000-000000000001",
        status: "requested",
        serviceName: "Bridal Makeup",
        eventStartsAt: "2027-02-14T09:00:00.000Z",
        eventEndsAt: "2027-02-14T12:00:00.000Z",
        quotedTotal: null,
        advanceRequired: null,
        balanceDue: null,
        createdAt: "2026-11-24T20:00:00.000Z",
      });

      const res = await request(app)
        .get("/api/v1/bookings/b0000000-0000-0000-0000-000000000001/status")
        .set("Authorization", "Bearer valid-access-token");

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe("requested");
      expect(res.body.data.serviceName).toBe("Bridal Makeup");
      expect(res.body.data).not.toHaveProperty("internalNotes");
      expect(res.body.data).not.toHaveProperty("accessTokenHash");
    });

    it("should reject status check without access token (401 UNAUTHENTICATED)", async () => {
      const res = await request(app).get(
        "/api/v1/bookings/b0000000-0000-0000-0000-000000000001/status"
      );

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe("UNAUTHENTICATED");
    });
  });
});
