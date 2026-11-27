import { describe, it, expect } from "vitest";
import request from "supertest";
import { app } from "../../src/app.js";

describe("Ping & Security Middleware Integration", () => {
  describe("GET /api/v1/ping", () => {
    it("should return operational status with timestamp", async () => {
      const res = await request(app).get("/api/v1/ping");

      expect(res.status).toBe(200);
      expect(res.body.data.message).toBe("Glamup API v1 operational");
      expect(res.body.data.timestamp).toBeDefined();
    });
  });

  describe("Security Headers (Helmet)", () => {
    it("should enforce robust security headers across responses", async () => {
      const res = await request(app).get("/api/v1/ping");

      expect(res.headers["x-content-type-options"]).toBe("nosniff");
      expect(res.headers["x-frame-options"]).toBe("SAMEORIGIN");
      expect(res.headers["strict-transport-security"]).toBeDefined();
    });
  });

  describe("Request Correlation ID (X-Request-Id)", () => {
    it("should echo client-provided X-Request-Id header", async () => {
      const customId = "trace-test-custom-123456";
      const res = await request(app)
        .get("/api/v1/ping")
        .set("X-Request-Id", customId);

      expect(res.headers["x-request-id"]).toBe(customId);
    });

    it("should auto-generate X-Request-Id header when absent", async () => {
      const res = await request(app).get("/api/v1/ping");

      expect(res.headers["x-request-id"]).toBeDefined();
      expect(typeof res.headers["x-request-id"]).toBe("string");
      expect(res.headers["x-request-id"].length).toBeGreaterThan(10);
    });
  });

  describe("Standard Error Schema Envelope", () => {
    it("should format unknown routes using consistent error envelope with requestId", async () => {
      const res = await request(app).get("/api/v1/unknown-endpoint-route");

      expect(res.status).toBe(404);
      expect(res.body.error).toBeDefined();
      expect(res.body.error.code).toBe("NOT_FOUND");
      expect(res.body.requestId).toBeDefined();
    });
  });
});
