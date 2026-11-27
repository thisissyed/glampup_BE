import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { app } from "../../src/app.js";
import { businessRepository } from "../../src/repositories/business.repository.js";
import { serviceRepository } from "../../src/repositories/service.repository.js";
import { availabilityRepository } from "../../src/repositories/availability.repository.js";
import { contentRepository } from "../../src/repositories/content.repository.js";

describe("Public API Endpoints (/api/v1/public)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe("GET /api/v1/public/business", () => {
    it("should return public business profile and settings", async () => {
      vi.spyOn(businessRepository, "getPublicProfile").mockResolvedValueOnce({
        id: "00000000-0000-0000-0000-000000000001",
        name: "Glamup With Rumsha",
        slug: "glamup-with-rumsha",
        timezone: "Asia/Kolkata",
        phone: "+919876543210",
        email: "contact@glamupwithrumsha.example.com",
        serviceAreaLabel: "Bengaluru",
        travelFeePolicy: { base_fee: 500 },
        upiId: "rumsha@upi",
        upiQrUrl: "https://example.com/qr.png",
        cancellationPolicy: "Advance non-refundable",
      });

      const res = await request(app).get("/api/v1/public/business");

      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe("Glamup With Rumsha");
      expect(res.body.data.slug).toBe("glamup-with-rumsha");
      expect(res.body.data.upiId).toBe("rumsha@upi");
    });
  });

  describe("GET /api/v1/public/services", () => {
    it("should list active services", async () => {
      vi.spyOn(serviceRepository, "findActiveServices").mockResolvedValueOnce([
        {
          id: "11111111-1111-1111-1111-111111111111",
          businessId: "00000000-0000-0000-0000-000000000001",
          name: "Bridal Makeup",
          description: "Full bridal glam",
          durationMinutes: 180,
          basePrice: "15000.00",
          prepBufferMinutes: 20,
          cleanupBufferMinutes: 20,
          displayOrder: 1,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);

      const res = await request(app).get("/api/v1/public/services");

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].name).toBe("Bridal Makeup");
      expect(res.body.meta.count).toBe(1);
    });

    it("should return service details by ID", async () => {
      vi.spyOn(serviceRepository, "findActiveServiceById").mockResolvedValueOnce({
        id: "11111111-1111-1111-1111-111111111111",
        businessId: "00000000-0000-0000-0000-000000000001",
        name: "Bridal Makeup",
        description: "Full bridal glam",
        durationMinutes: 180,
        basePrice: "15000.00",
        prepBufferMinutes: 20,
        cleanupBufferMinutes: 20,
        displayOrder: 1,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await request(app).get("/api/v1/public/services/11111111-1111-1111-1111-111111111111");

      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe("11111111-1111-1111-1111-111111111111");
    });

    it("should return 404 when active service is not found", async () => {
      vi.spyOn(serviceRepository, "findActiveServiceById").mockResolvedValueOnce(null);

      const res = await request(app).get("/api/v1/public/services/non-existent-id");

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe("NOT_FOUND");
    });
  });

  describe("GET /api/v1/public/portfolio", () => {
    it("should list only published and consented portfolio content", async () => {
      vi.spyOn(contentRepository, "findPublishedConsentedContent").mockResolvedValueOnce([
        {
          id: "item-1",
          businessId: "00000000-0000-0000-0000-000000000001",
          title: "Bridal Look 2026",
          description: "South Indian Bridal Glam",
          category: "bridal",
          mimeType: "image/jpeg",
          publicUrl: "https://cdn.example.com/bridal1.jpg",
          thumbnailUrl: null,
          fileSizeBytes: 204800,
          width: 1920,
          height: 1080,
          durationSeconds: null,
          metadata: {},
          displayOrder: 1,
          isPublished: true,
          consentGiven: true,
          consentAt: new Date(),
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]);

      const res = await request(app).get("/api/v1/public/portfolio");

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].title).toBe("Bridal Look 2026");
      expect(res.body.data[0].consentGiven).toBe(true);
    });
  });

  describe("GET /api/v1/public/availability", () => {
    it("should reject request when 'from' or 'to' is missing", async () => {
      const res = await request(app).get("/api/v1/public/availability?from=2027-02-01T00:00:00Z");

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("should reject request when 'to' is before 'from'", async () => {
      const res = await request(app).get(
        "/api/v1/public/availability?from=2027-02-05T00:00:00Z&to=2027-02-01T00:00:00Z"
      );

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("should return bookable windows and never expose internal notes", async () => {
      vi.spyOn(availabilityRepository, "findPublicSlotsInRange").mockResolvedValueOnce([
        {
          startsAt: new Date("2027-02-14T09:00:00+05:30"),
          endsAt: new Date("2027-02-14T17:00:00+05:30"),
          status: "available",
        },
      ]);
      vi.spyOn(availabilityRepository, "findActiveReservedRanges").mockResolvedValueOnce([]);

      const res = await request(app).get(
        `/api/v1/public/availability?from=${encodeURIComponent("2027-02-14T00:00:00+05:30")}&to=${encodeURIComponent("2027-02-15T00:00:00+05:30")}`
      );

      expect(res.status).toBe(200);
      expect(res.body.data.timezone).toBe("Asia/Kolkata");
      expect(res.body.data.slots).toHaveLength(1);
      expect(res.body.data.slots[0]).not.toHaveProperty("note");
      expect(res.body.data.slots[0]).not.toHaveProperty("reason");
    });
  });
});
