import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { app } from "../../src/app.js";
import { bookingService } from "../../src/services/booking.service.js";
import { authService } from "../../src/services/auth.service.js";
import { InvalidStateTransitionError } from "../../src/utils/errors.js";

describe("Admin Booking API Endpoints (/api/v1/admin/bookings)", () => {
  let adminToken: string;

  beforeEach(() => {
    vi.restoreAllMocks();
    adminToken = authService.createAdminSessionToken();
  });

  it("should reject unauthenticated requests (401 UNAUTHENTICATED)", async () => {
    const res = await request(app).get("/api/v1/admin/bookings");

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("should return paginated bookings for authenticated admin", async () => {
    vi.spyOn(bookingService, "listBookingsForAdmin").mockResolvedValueOnce({
      bookings: [
        {
          id: "b0000000-0000-0000-0000-000000000001",
          status: "requested",
          eventStartsAt: new Date("2027-02-14T09:00:00Z"),
          serviceNameSnapshot: "Bridal Makeup",
          customer: {
            fullName: "Ananya Sharma",
            phone: "+919876543210",
          },
        },
      ],
      total: 1,
      page: 1,
      limit: 20,
    });

    const res = await request(app)
      .get("/api/v1/admin/bookings")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.meta.total).toBe(1);
  });

  it("should reject booking if status is requested", async () => {
    vi.spyOn(bookingService, "rejectBooking").mockResolvedValueOnce({
      id: "b0000000-0000-0000-0000-000000000001",
      businessId: "00000000-0000-0000-0000-000000000001",
      customerId: "c0000000-0000-0000-0000-000000000001",
      serviceId: "s0000000-0000-0000-0000-000000000001",
      status: "rejected",
      eventStartsAt: new Date(),
      eventEndsAt: new Date(),
      eventAddress: "Indiranagar",
      peopleCount: 1,
      customerNotes: null,
      serviceNameSnapshot: "Bridal",
      serviceDurationMinutesSnapshot: 180,
      prepBufferMinutesSnapshot: 15,
      travelBufferMinutesSnapshot: 30,
      cleanupBufferMinutesSnapshot: 15,
      quotedTotal: null,
      travelFee: null,
      advanceRequired: null,
      balanceDue: null,
      currency: "INR",
      cancellationPolicySnapshot: null,
      currentQuotationRevisionId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      confirmedAt: null,
      completedAt: null,
      cancelledAt: null,
    });

    const res = await request(app)
      .post("/api/v1/admin/bookings/b0000000-0000-0000-0000-000000000001/reject")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ reason: "Schedule conflict" });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("rejected");
  });

  it("should return 409 INVALID_STATE_TRANSITION when attempting invalid status transitions", async () => {
    vi.spyOn(bookingService, "completeBooking").mockRejectedValueOnce(
      new InvalidStateTransitionError("Only confirmed bookings can be completed.")
    );

    const res = await request(app)
      .post("/api/v1/admin/bookings/b0000000-0000-0000-0000-000000000001/complete")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("INVALID_STATE_TRANSITION");
  });
});
