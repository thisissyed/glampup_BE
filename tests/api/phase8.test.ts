import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { app } from "../../src/app.js";
import { authService } from "../../src/services/auth.service.js";
import { contentService } from "../../src/services/content.service.js";
import { otpService } from "../../src/services/otp.service.js";
import { ValidationError } from "../../src/utils/errors.js";

describe("Phase 8 Endpoints: Content, Settings & Customer OTP", () => {
  let adminToken: string;

  beforeEach(() => {
    vi.restoreAllMocks();
    adminToken = authService.createAdminSessionToken();
  });

  describe("Admin Content & Upload Intents", () => {
    it("POST /api/v1/admin/content/upload-intents should return presigned upload details", async () => {
      vi.spyOn(contentService, "createUploadIntent").mockResolvedValueOnce({
        uploadUrl: "https://glamup-portfolio.s3.amazonaws.com/portfolio/uuid.mp4",
        objectKey: "portfolio/uuid.mp4",
        publicUrl: "https://cdn.glamup.example.com/portfolio/uuid.mp4",
        expiresAt: "2027-02-01T12:00:00.000Z",
      });

      const res = await request(app)
        .post("/api/v1/admin/content/upload-intents")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          fileName: "bridal-look.mp4",
          mimeType: "video/mp4",
          fileSizeBytes: 52428800,
        });

      expect(res.status).toBe(201);
      expect(res.body.data.uploadUrl).toBeDefined();
      expect(res.body.data.objectKey).toBe("portfolio/uuid.mp4");
    });

    it("POST /api/v1/admin/content/:id/publish should reject publication if consent is missing", async () => {
      vi.spyOn(contentService, "publishContent").mockRejectedValueOnce(
        new ValidationError("Client consent must be recorded before publishing media.")
      );

      const res = await request(app)
        .post("/api/v1/admin/content/c0000000-0000-0000-0000-000000000001/publish")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });
  });

  describe("Customer Phone OTP & Booking Lookup", () => {
    it("should issue OTP challenge for valid phone number", async () => {
      const res = await request(app)
        .post("/api/v1/auth/otp/request")
        .send({ phone: "+919876543210" });

      expect(res.status).toBe(200);
      expect(res.body.data.challengeId).toBeDefined();
    });

    it("GET /api/v1/customer/bookings should reject unauthenticated request (401)", async () => {
      const res = await request(app).get("/api/v1/customer/bookings");

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe("UNAUTHENTICATED");
    });
  });
});
