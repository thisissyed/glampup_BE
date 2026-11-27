import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { app } from "../../src/app.js";
import { pool } from "../../src/config/database.js";
import { authService } from "../../src/services/auth.service.js";

describe("Admin Availability API Endpoints (/api/v1/admin/availability)", () => {
  let adminToken: string;

  beforeEach(() => {
    vi.restoreAllMocks();
    adminToken = authService.createAdminSessionToken();
  });

  describe("Authentication Guard", () => {
    it("should reject unauthenticated requests (401 UNAUTHENTICATED)", async () => {
      const res = await request(app).get("/api/v1/admin/availability");

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe("UNAUTHENTICATED");
    });
  });

  describe("GET /api/v1/admin/availability", () => {
    it("should list availability slots for authenticated admin", async () => {
      vi.spyOn(pool, "query").mockResolvedValueOnce({
        rows: [
          {
            id: "a0000000-0000-0000-0000-000000000001",
            business_id: "00000000-0000-0000-0000-000000000001",
            starts_at: "2027-02-14T08:00:00.000Z",
            ends_at: "2027-02-14T18:00:00.000Z",
            status: "available",
            note: "Open for bookings",
          },
        ],
        command: "SELECT",
        rowCount: 1,
        oid: 0,
        fields: [],
      } as any);

      const res = await request(app)
        .get("/api/v1/admin/availability")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].status).toBe("available");
      expect(res.body.meta.total).toBe(1);
    });
  });

  describe("POST /api/v1/admin/availability", () => {
    it("should reject slot creation if endsAt is before startsAt (400 VALIDATION_ERROR)", async () => {
      const res = await request(app)
        .post("/api/v1/admin/availability")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          startsAt: "2027-02-14T18:00:00.000Z",
          endsAt: "2027-02-14T08:00:00.000Z", // Earlier than startsAt
          status: "available",
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("should reject invalid status value (400 VALIDATION_ERROR)", async () => {
      const res = await request(app)
        .post("/api/v1/admin/availability")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          startsAt: "2027-02-14T08:00:00.000Z",
          endsAt: "2027-02-14T18:00:00.000Z",
          status: "pending_review", // Not in enum
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("should reject marking unavailable if range overlaps an active booking (409 CONFLICT)", async () => {
      // Mock conflict query finding 1 active booking overlapping
      vi.spyOn(pool, "query").mockResolvedValueOnce({
        rows: [{ id: "b0000000-0000-0000-0000-000000000001" }],
        command: "SELECT",
        rowCount: 1,
        oid: 0,
        fields: [],
      } as any);

      const res = await request(app)
        .post("/api/v1/admin/availability")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          startsAt: "2027-02-14T08:00:00.000Z",
          endsAt: "2027-02-14T18:00:00.000Z",
          status: "unavailable",
          note: "Personal vacation day",
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("CONFLICT");
      expect(res.body.error.message).toContain("conflict");
    });

    it("should create available slot successfully (201 Created)", async () => {
      vi.spyOn(pool, "query").mockResolvedValueOnce({
        rows: [
          {
            id: "a0000000-0000-0000-0000-000000000002",
            business_id: "00000000-0000-0000-0000-000000000001",
            starts_at: "2027-02-20T08:00:00.000Z",
            ends_at: "2027-02-20T18:00:00.000Z",
            status: "available",
            note: "Weekend wedding slot",
          },
        ],
        command: "INSERT",
        rowCount: 1,
        oid: 0,
        fields: [],
      } as any);

      const res = await request(app)
        .post("/api/v1/admin/availability")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          startsAt: "2027-02-20T08:00:00.000Z",
          endsAt: "2027-02-20T18:00:00.000Z",
          status: "available",
          note: "Weekend wedding slot",
        });

      expect(res.status).toBe(201);
      expect(res.body.data.id).toBe("a0000000-0000-0000-0000-000000000002");
      expect(res.body.data.status).toBe("available");
    });
  });

  describe("DELETE /api/v1/admin/availability/:slotId", () => {
    it("should delete existing slot successfully (200 OK)", async () => {
      vi.spyOn(pool, "query").mockResolvedValueOnce({
        rows: [{ id: "a0000000-0000-0000-0000-000000000002" }],
        command: "DELETE",
        rowCount: 1,
        oid: 0,
        fields: [],
      } as any);

      const res = await request(app)
        .delete("/api/v1/admin/availability/a0000000-0000-0000-0000-000000000002")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.meta.message).toContain("deleted");
    });

    it("should return 404 NOT_FOUND when slot does not exist", async () => {
      vi.spyOn(pool, "query").mockResolvedValueOnce({
        rows: [],
        command: "DELETE",
        rowCount: 0,
        oid: 0,
        fields: [],
      } as any);

      const res = await request(app)
        .delete("/api/v1/admin/availability/non-existent-uuid")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe("NOT_FOUND");
    });
  });
});
