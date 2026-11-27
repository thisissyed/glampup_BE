import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { app } from "../../src/app.js";
import { paymentService } from "../../src/services/payment.service.js";
import { paymentVerificationService } from "../../src/services/payment-verification.service.js";
import { authService } from "../../src/services/auth.service.js";
import { QuoteExpiredError, InvalidStateTransitionError } from "../../src/utils/errors.js";

describe("Payment Claims & Verification API Endpoints", () => {
  let adminToken: string;

  beforeEach(() => {
    vi.restoreAllMocks();
    adminToken = authService.createAdminSessionToken();
  });

  describe("POST /api/v1/bookings/:bookingId/payment-claims", () => {
    it("should submit payment claim and move booking to payment_verification (never confirmed)", async () => {
      vi.spyOn(paymentService, "submitAdvancePaymentClaim").mockResolvedValueOnce({
        paymentId: "p0000000-0000-0000-0000-000000000001",
        paymentStatus: "submitted",
        bookingStatus: "payment_verification",
        message: "Payment submitted for verification. Booking is not confirmed yet.",
      });

      const res = await request(app)
        .post("/api/v1/bookings/b0000000-0000-0000-0000-000000000001/payment-claims")
        .set("Authorization", "Bearer valid-booking-access-token")
        .send({
          paymentPurpose: "advance",
          claimedAmount: "5000.00",
          paymentMethod: "upi",
          transactionReference: "UPI-REF-987654321",
        });

      expect(res.status).toBe(201);
      expect(res.body.data.paymentStatus).toBe("submitted");
      expect(res.body.data.bookingStatus).toBe("payment_verification");
    });

    it("should reject payment claim after quote deadline has passed (409 QUOTE_EXPIRED)", async () => {
      vi.spyOn(paymentService, "submitAdvancePaymentClaim").mockRejectedValueOnce(
        new QuoteExpiredError("The quotation payment deadline has passed.")
      );

      const res = await request(app)
        .post("/api/v1/bookings/b0000000-0000-0000-0000-000000000001/payment-claims")
        .set("Authorization", "Bearer valid-booking-access-token")
        .send({
          paymentPurpose: "advance",
          claimedAmount: "5000.00",
          paymentMethod: "upi",
          transactionReference: "UPI-REF-987654321",
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("QUOTE_EXPIRED");
    });
  });

  describe("Admin Verification: POST /api/v1/admin/payments/:paymentId/verify", () => {
    it("should verify advance payment and atomically confirm booking", async () => {
      vi.spyOn(paymentVerificationService, "verifyAdvancePayment").mockResolvedValueOnce({
        paymentId: "p0000000-0000-0000-0000-000000000001",
        paymentStatus: "verified",
        bookingId: "b0000000-0000-0000-0000-000000000001",
        bookingStatus: "confirmed",
        confirmedAt: "2026-11-24T21:00:00.000Z",
      });

      const res = await request(app)
        .post("/api/v1/admin/payments/p0000000-0000-0000-0000-000000000001/verify")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          verifiedAmount: "5000.00",
          verificationNotes: "Matched UPI bank credit transaction.",
        });

      expect(res.status).toBe(200);
      expect(res.body.data.paymentStatus).toBe("verified");
      expect(res.body.data.bookingStatus).toBe("confirmed");
      expect(res.body.data.confirmedAt).toBeDefined();
    });

    it("should reject payment verification if claim is not submitted (409 INVALID_STATE_TRANSITION)", async () => {
      vi.spyOn(paymentVerificationService, "verifyAdvancePayment").mockRejectedValueOnce(
        new InvalidStateTransitionError("Only 'submitted' claims can be verified.")
      );

      const res = await request(app)
        .post("/api/v1/admin/payments/p0000000-0000-0000-0000-000000000001/verify")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          verifiedAmount: "5000.00",
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("INVALID_STATE_TRANSITION");
    });
  });

  describe("Admin Rejection: POST /api/v1/admin/payments/:paymentId/reject", () => {
    it("should reject claim and return booking to awaiting_advance if deadline is valid", async () => {
      vi.spyOn(paymentVerificationService, "rejectPaymentClaim").mockResolvedValueOnce({
        paymentId: "p0000000-0000-0000-0000-000000000001",
        paymentStatus: "rejected",
        bookingId: "b0000000-0000-0000-0000-000000000001",
        bookingStatus: "awaiting_advance",
      });

      const res = await request(app)
        .post("/api/v1/admin/payments/p0000000-0000-0000-0000-000000000001/reject")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          reason: "No matching transaction reference in bank statement.",
        });

      expect(res.status).toBe(200);
      expect(res.body.data.paymentStatus).toBe("rejected");
      expect(res.body.data.bookingStatus).toBe("awaiting_advance");
    });
  });
});
