import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { app } from "../../src/app.js";
import { quotationService } from "../../src/services/quotation.service.js";
import { authService } from "../../src/services/auth.service.js";
import { SlotConflictError, InvalidStateTransitionError } from "../../src/utils/errors.js";

describe("Quotation Issuance API Endpoints (/api/v1/admin/bookings/:bookingId/quotations)", () => {
  let adminToken: string;

  beforeEach(() => {
    vi.restoreAllMocks();
    adminToken = authService.createAdminSessionToken();
  });

  it("should issue quotation and return 201 with awaiting_advance status", async () => {
    vi.spyOn(quotationService, "issueQuotation").mockResolvedValueOnce({
      bookingId: "b0000000-0000-0000-0000-000000000001",
      quotationRevisionId: "q0000000-0000-0000-0000-000000000001",
      revisionNumber: 1,
      status: "awaiting_advance",
      quotedTotal: "15000.00",
      travelFee: "1000.00",
      advanceRequired: "5000.00",
      balanceDue: "10000.00",
      paymentDeadline: "2027-02-01T18:00:00.000Z",
      cancellationPolicySnapshot: "Advance non-refundable within 48h.",
    });

    const res = await request(app)
      .post("/api/v1/admin/bookings/b0000000-0000-0000-0000-000000000001/quotations")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        quotedTotal: "15000.00",
        travelFee: "1000.00",
        advanceRequired: "5000.00",
        paymentDeadline: "2027-02-01T18:00:00.000Z",
        cancellationPolicySnapshot: "Advance non-refundable within 48h.",
      });

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe("awaiting_advance");
    expect(res.body.data.balanceDue).toBe("10000.00");
    expect(res.body.data.revisionNumber).toBe(1);
  });

  it("should reject quotation when advance is greater than total (400 VALIDATION_ERROR)", async () => {
    const res = await request(app)
      .post("/api/v1/admin/bookings/b0000000-0000-0000-0000-000000000001/quotations")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        quotedTotal: "5000.00",
        travelFee: "0.00",
        advanceRequired: "6000.00", // invalid: advance > total
        paymentDeadline: "2027-02-01T18:00:00.000Z",
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("should return 409 SLOT_CONFLICT when overlapping with an active reservation", async () => {
    vi.spyOn(quotationService, "issueQuotation").mockRejectedValueOnce(
      new SlotConflictError("The selected appointment time is no longer available.")
    );

    const res = await request(app)
      .post("/api/v1/admin/bookings/b0000000-0000-0000-0000-000000000001/quotations")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        quotedTotal: "10000.00",
        travelFee: "500.00",
        advanceRequired: "3000.00",
        paymentDeadline: "2027-02-01T18:00:00.000Z",
      });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("SLOT_CONFLICT");
  });

  it("should return 409 INVALID_STATE_TRANSITION when booking is not in requested status", async () => {
    vi.spyOn(quotationService, "issueQuotation").mockRejectedValueOnce(
      new InvalidStateTransitionError("Only 'requested' bookings can receive a quotation.")
    );

    const res = await request(app)
      .post("/api/v1/admin/bookings/b0000000-0000-0000-0000-000000000001/quotations")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        quotedTotal: "10000.00",
        travelFee: "500.00",
        advanceRequired: "3000.00",
        paymentDeadline: "2027-02-01T18:00:00.000Z",
      });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("INVALID_STATE_TRANSITION");
  });
});
