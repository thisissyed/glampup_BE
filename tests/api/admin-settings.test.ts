import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { app } from "../../src/app.js";
import { pool } from "../../src/config/database.js";
import { authService } from "../../src/services/auth.service.js";

describe("Admin Settings API Endpoints (/api/v1/admin/settings)", () => {
  let adminToken: string;

  beforeEach(() => {
    vi.restoreAllMocks();
    adminToken = authService.createAdminSessionToken();
  });

  describe("Authentication Guard", () => {
    it("should reject unauthenticated requests (401 UNAUTHENTICATED)", async () => {
      const res = await request(app).get("/api/v1/admin/settings");

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe("UNAUTHENTICATED");
    });
  });

  describe("GET /api/v1/admin/settings", () => {
    it("should return settings for authenticated admin", async () => {
      vi.spyOn(pool, "query").mockResolvedValueOnce({
        rows: [
          {
            business_id: "00000000-0000-0000-0000-000000000001",
            timezone: "Asia/Kolkata",
            phone: "+919876543210",
            email: "rumsha@glamup.example.com",
            service_area_label: "Bengaluru & surrounding regions",
            travel_fee_policy: { baseIncludedKm: 15, perKmRateInr: 25 },
            upi_id: "rumsha@okhdfcbank",
            upi_qr_url: "https://glamup.example.com/qr.png",
            cancellation_policy: "Non-refundable advance within 7 days of event.",
            verification_reminder_hours: 24,
            business_name: "Glamup With Rumsha",
            business_slug: "glamup-with-rumsha",
          },
        ],
        command: "SELECT",
        rowCount: 1,
        oid: 0,
        fields: [],
      } as any);

      const res = await request(app)
        .get("/api/v1/admin/settings")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.upi_id).toBe("rumsha@okhdfcbank");
      expect(res.body.data.business_name).toBe("Glamup With Rumsha");
    });
  });

  describe("PATCH /api/v1/admin/settings", () => {
    it("should reject invalid email format (400 VALIDATION_ERROR)", async () => {
      const res = await request(app)
        .patch("/api/v1/admin/settings")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          email: "invalid-email-address",
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("should reject empty update payload with 400 VALIDATION_ERROR", async () => {
      const res = await request(app)
        .patch("/api/v1/admin/settings")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
      expect(res.body.error.message).toContain("No settings fields provided");
    });

    it("should reject negative verification reminder hours (400 VALIDATION_ERROR)", async () => {
      const res = await request(app)
        .patch("/api/v1/admin/settings")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          verificationReminderHours: -5,
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("should update settings successfully (200 OK)", async () => {
      vi.spyOn(pool, "query").mockResolvedValueOnce({
        rows: [
          {
            business_id: "00000000-0000-0000-0000-000000000001",
            upi_id: "newupi@okaxis",
            service_area_label: "Bengaluru, Mysuru & Mangaluru",
          },
        ],
        command: "UPDATE",
        rowCount: 1,
        oid: 0,
        fields: [],
      } as any);

      const res = await request(app)
        .patch("/api/v1/admin/settings")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          upiId: "newupi@okaxis",
          serviceAreaLabel: "Bengaluru, Mysuru & Mangaluru",
        });

      expect(res.status).toBe(200);
      expect(res.body.data.upi_id).toBe("newupi@okaxis");
      expect(res.body.meta.message).toContain("Business settings updated");
    });
  });
});
