import { describe, it, expect } from "vitest";
import { createBookingSchema } from "../../src/validators/booking.validator.js";
import { issueQuotationSchema } from "../../src/validators/quotation.validator.js";
import {
  paymentClaimSchema,
  verifyPaymentSchema,
  rejectPaymentSchema,
} from "../../src/validators/payment.validator.js";

describe("Validation Schemas Unit Tests", () => {
  describe("createBookingSchema", () => {
    it("should accept valid booking input with string address", () => {
      const input = {
        serviceId: "00000000-0000-0000-0000-000000000001",
        eventStartsAt: "2027-02-14T10:00:00Z",
        customer: {
          fullName: "Priya Sharma",
          phone: "+919876543210",
          email: "priya@example.com",
        },
        eventAddress: "Villa 12, Indiranagar, Bengaluru",
        peopleCount: 2,
      };

      const result = createBookingSchema.safeParse(input);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.eventAddress).toBe("Villa 12, Indiranagar, Bengaluru");
        expect(result.data.peopleCount).toBe(2);
      }
    });

    it("should transform structured address object into formatted string", () => {
      const input = {
        serviceId: "00000000-0000-0000-0000-000000000001",
        eventStartsAt: "2027-02-14T10:00:00Z",
        customer: {
          fullName: "Priya Sharma",
          phone: "+919876543210",
        },
        eventAddress: {
          line1: "Flat 402, Sunshine Heights",
          line2: "12th Cross",
          landmark: "Near Metro Station",
          city: "Bengaluru",
          state: "Karnataka",
          postalCode: "560038",
        },
      };

      const result = createBookingSchema.safeParse(input);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.eventAddress).toContain("Flat 402, Sunshine Heights");
        expect(result.data.eventAddress).toContain("Landmark: Near Metro Station");
        expect(result.data.eventAddress).toContain("Bengaluru");
      }
    });

    it("should reject invalid UUID serviceId", () => {
      const input = {
        serviceId: "invalid-uuid",
        eventStartsAt: "2027-02-14T10:00:00Z",
        customer: { fullName: "A", phone: "123" },
        eventAddress: "Test",
      };

      const result = createBookingSchema.safeParse(input);
      expect(result.success).toBe(false);
    });

    it("should reject peopleCount exceeding maximum 20", () => {
      const input = {
        serviceId: "00000000-0000-0000-0000-000000000001",
        eventStartsAt: "2027-02-14T10:00:00Z",
        customer: { fullName: "Priya Sharma", phone: "9876543210" },
        eventAddress: "Indiranagar, Bengaluru",
        peopleCount: 25,
      };

      const result = createBookingSchema.safeParse(input);
      expect(result.success).toBe(false);
    });
  });

  describe("issueQuotationSchema", () => {
    it("should accept valid quotation numbers", () => {
      const input = {
        quotedTotal: 15000,
        travelFee: 500,
        advanceRequired: 5000,
        paymentDeadline: "2027-02-10T12:00:00Z",
      };

      const result = issueQuotationSchema.safeParse(input);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.quotedTotal).toBe("15000");
        expect(result.data.travelFee).toBe("500");
        expect(result.data.advanceRequired).toBe("5000");
      }
    });

    it("should reject advanceRequired greater than quotedTotal", () => {
      const input = {
        quotedTotal: "10000",
        advanceRequired: "12000", // Exceeds total
        paymentDeadline: "2027-02-10T12:00:00Z",
      };

      const result = issueQuotationSchema.safeParse(input);
      expect(result.success).toBe(false);
    });

    it("should reject zero or negative quotedTotal", () => {
      const input = {
        quotedTotal: "0",
        advanceRequired: "0",
        paymentDeadline: "2027-02-10T12:00:00Z",
      };

      const result = issueQuotationSchema.safeParse(input);
      expect(result.success).toBe(false);
    });
  });

  describe("paymentClaimSchema & verifyPaymentSchema", () => {
    it("should validate and parse payment claim", () => {
      const input = {
        claimedAmount: 5000,
        paymentMethod: "upi",
        transactionReference: "UPI-TXN-987654321",
        proofUrl: "https://glamup.example.com/receipt.jpg",
      };

      const result = paymentClaimSchema.safeParse(input);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.paymentPurpose).toBe("advance");
        expect(result.data.claimedAmount).toBe("5000");
      }
    });

    it("should reject empty transaction reference", () => {
      const input = {
        claimedAmount: 5000,
        transactionReference: "",
      };

      const result = paymentClaimSchema.safeParse(input);
      expect(result.success).toBe(false);
    });

    it("should validate verifyPaymentSchema and rejectPaymentSchema", () => {
      const verifyResult = verifyPaymentSchema.safeParse({
        verifiedAmount: "5000.00",
        verificationNotes: "Verified via HDFC netbanking.",
      });
      expect(verifyResult.success).toBe(true);

      const rejectResult = rejectPaymentSchema.safeParse({
        reason: "Reference not found in bank account statement.",
      });
      expect(rejectResult.success).toBe(true);
    });
  });
});
