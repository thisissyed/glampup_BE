import { describe, it, expect, vi } from "vitest";
import request from "supertest";
import { app } from "../../src/app.js";
import * as dbConfig from "../../src/config/database.js";

describe("Health & System Endpoints", () => {
  it("GET /api/v1/health should return 200 when database is healthy", async () => {
    vi.spyOn(dbConfig, "checkDatabaseHealth").mockResolvedValueOnce(true);

    const res = await request(app).get("/api/v1/health");

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("ok");
    expect(res.body.data.database).toBe("connected");
    expect(res.headers["x-request-id"]).toBeDefined();
  });

  it("GET /api/v1/health should return 503 when database is unreachable", async () => {
    vi.spyOn(dbConfig, "checkDatabaseHealth").mockResolvedValueOnce(false);

    const res = await request(app).get("/api/v1/health");

    expect(res.status).toBe(503);
    expect(res.body.data.status).toBe("degraded");
    expect(res.body.data.database).toBe("unreachable");
  });

  it("Non-existent route should return 404 in documented error envelope", async () => {
    const res = await request(app).get("/api/v1/non-existent-route");

    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty("error");
    expect(res.body.error.code).toBe("NOT_FOUND");
    expect(res.body.requestId).toBeDefined();
  });
});
