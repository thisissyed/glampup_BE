import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { app } from "../../src/app.js";
import { authService } from "../../src/services/auth.service.js";
import { pool } from "../../src/config/database.js";

describe("Admin Services API Endpoints", () => {
  let adminToken: string;
  let createdServiceId: string;

  beforeAll(async () => {
    adminToken = authService.createAdminSessionToken();
  });

  afterAll(async () => {
    if (createdServiceId) {
      await pool.query("DELETE FROM services WHERE id = $1", [createdServiceId]);
    }
  });

  it("should list all services including active and inactive", async () => {
    const res = await request(app)
      .get("/api/v1/dashboard/services")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toBeInstanceOf(Array);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
  });

  it("should create a new service via POST /api/v1/dashboard/services", async () => {
    const res = await request(app)
      .post("/api/v1/dashboard/services")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Test Haute Couture Glam",
        description: "Bespoke test service for vitest verification",
        durationMinutes: 120,
        basePrice: 12500,
        isActive: true,
      });

    expect(res.status).toBe(201);
    expect(res.body.data.name).toBe("Test Haute Couture Glam");
    expect(res.body.data.durationMinutes).toBe(120);
    expect(res.body.data.isActive).toBe(true);
    createdServiceId = res.body.data.id;
  });

  it("should update a service via PUT /api/v1/dashboard/services/:id", async () => {
    const res = await request(app)
      .put(`/api/v1/dashboard/services/${createdServiceId}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Updated Haute Couture Glam",
        basePrice: 14000,
      });

    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe("Updated Haute Couture Glam");
    expect(Number(res.body.data.basePrice)).toBe(14000);
  });

  it("should toggle service active status via POST /api/v1/dashboard/services/:id/toggle-active", async () => {
    const res = await request(app)
      .post(`/api/v1/dashboard/services/${createdServiceId}/toggle-active`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ isActive: false });

    expect(res.status).toBe(200);
    expect(res.body.data.isActive).toBe(false);

    // Verify it is excluded from public services
    const pubRes = await request(app).get("/api/v1/public/services");
    expect(pubRes.status).toBe(200);
    const found = pubRes.body.data.find((s: any) => s.id === createdServiceId);
    expect(found).toBeUndefined();
  });

  it("should delete service via DELETE /api/v1/dashboard/services/:id", async () => {
    const res = await request(app)
      .delete(`/api/v1/dashboard/services/${createdServiceId}`)
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.success).toBe(true);
  });
});
