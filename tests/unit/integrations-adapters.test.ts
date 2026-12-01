import { describe, it, expect, vi, beforeEach } from "vitest";
import { cloudinaryStorageAdapter } from "../../src/integrations/storage/cloudinary-storage.adapter.js";
import { s3StorageAdapter } from "../../src/integrations/storage/s3-storage.adapter.js";
import { nodemailerAdapter } from "../../src/integrations/email/nodemailer.adapter.js";
import { otpService } from "../../src/services/otp.service.js";
import { ValidationError } from "../../src/utils/errors.js";

describe("Integrations & Storage Adapters Unit Tests", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe("CloudinaryStorageAdapter (Active Storage Provider)", () => {
    it("should generate a valid signed upload intent for image", async () => {
      const intent = await cloudinaryStorageAdapter.generateUploadIntent(
        "portfolio-look-1.webp",
        "image/webp",
        5 * 1024 * 1024 // 5 MB
      );

      expect(intent.uploadUrl).toContain("api.cloudinary.com");
      expect(intent.uploadUrl).toContain("/image/upload");
      expect(intent.apiKey).toBeDefined();
      expect(intent.timestamp).toBeDefined();
      expect(intent.signature).toBeDefined();
      expect(intent.folder).toBeDefined();
      expect(intent.publicUrl).toContain("res.cloudinary.com");
      expect(intent.publicUrl).toContain("/image/upload/");
    });

    it("should generate a valid signed upload intent for video", async () => {
      const intent = await cloudinaryStorageAdapter.generateUploadIntent(
        "makeup-timelapse.mp4",
        "video/mp4",
        150 * 1024 * 1024 // 150 MB
      );

      expect(intent.uploadUrl).toContain("/video/upload");
      expect(intent.publicUrl).toContain("/video/upload/");
      expect(intent.signature).toBeDefined();
    });

    it("should reject disallowed MIME types", async () => {
      await expect(
        cloudinaryStorageAdapter.generateUploadIntent("document.pdf", "application/pdf", 1024)
      ).rejects.toThrow(ValidationError);
    });

    it("should reject file size exceeding image limit (> 25MB)", async () => {
      await expect(
        cloudinaryStorageAdapter.generateUploadIntent("huge.jpg", "image/jpeg", 30 * 1024 * 1024)
      ).rejects.toThrow(ValidationError);
    });
  });

  describe("S3StorageAdapter (Standby Storage Provider)", () => {
    it("should remain fully functional on standby", async () => {
      const intent = await s3StorageAdapter.generateUploadIntent(
        "standby-backup.png",
        "image/png",
        2 * 1024 * 1024
      );

      expect(intent.uploadUrl).toBeDefined();
      expect(intent.objectKey).toContain("portfolio/");
      expect(intent.publicUrl).toBeDefined();
      expect(intent.expiresAt).toBeDefined();
    });
  });

  describe("NodemailerAdapter (Active Email OTP Transport)", () => {
    it("should dispatch OTP email to kkaifshaikh.27@gmail.com and return messageId", async () => {
      const result = await nodemailerAdapter.sendOtpEmail("kkaifshaikh.27@gmail.com", "482910");

      expect(result.messageId).toBeDefined();
      expect(typeof result.messageId).toBe("string");
    });

    it("should dispatch admin booking notification email to kkaifshaikh.27@gmail.com", async () => {
      const result = await nodemailerAdapter.sendAdminNewBookingNotification({
        bookingId: "00000000-0000-0000-0000-000000000099",
        bookingReference: "GLM-TESTMAIL",
        customerName: "Test Client",
        customerPhone: "+919876543210",
        customerEmail: "rs0256346@gmail.com",
        serviceName: "Bridal Signature Artistry",
        eventStartsAt: new Date("2026-12-25T10:00:00.000Z"),
        eventAddress: "Taj Palace, Mumbai",
        peopleCount: 1,
        customerNotes: "Nodemailer test dispatch",
        adminEmail: "kkaifshaikh.27@gmail.com",
      });

      expect(result.messageId).toBeDefined();
      expect(result.messageId).not.toBe("failed");
      expect(typeof result.messageId).toBe("string");
    });
  });

  describe("OtpService (Dual Provider: Email Active & Phone Standby)", () => {
    it("should route email input to Nodemailer email OTP flow", async () => {
      const result = await otpService.requestOtp("shreya@example.com");

      expect(result.channel).toBe("email");
      expect(result.challengeId).toBeDefined();
      expect(result.message).toContain("OTP sent to shreya@example.com");
      expect(result.mockCode).toBeDefined();
    });

    it("should route phone input to standby SMS OTP flow", async () => {
      const result = await otpService.requestOtp("+919876543299");

      expect(result.channel).toBe("sms");
      expect(result.challengeId).toBeDefined();
      expect(result.message).toContain("+919876543299");
      expect(result.mockCode).toBeDefined();
    });

    it("should reject invalid email format in email OTP request", async () => {
      await expect(otpService.requestEmailOtp("invalid-not-an-email@")).rejects.toThrow(ValidationError);
    });
  });
});
