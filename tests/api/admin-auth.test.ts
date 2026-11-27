import { describe, it, expect } from "vitest";
import request from "supertest";
import { app } from "../../src/app.js";
import { env } from "../../src/config/env.js";

describe("Admin Auth API Endpoints (/api/v1/admin/auth)", () => {
  it("should fail login with invalid secret (401 UNAUTHENTICATED)", async () => {
    const res = await request(app)
      .post("/api/v1/admin/auth/login")
      .send({ secret: "wrong_password_123" });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("should succeed login with valid secret and set secure HTTP-only cookie", async () => {
    const res = await request(app)
      .post("/api/v1/admin/auth/login")
      .send({ secret: env.OWNER_LOGIN_SECRET });

    expect(res.status).toBe(200);
    expect(res.body.data.authenticated).toBe(true);
    expect(res.body.data.role).toBe("admin");

    const cookieHeader = res.headers["set-cookie"];
    expect(cookieHeader).toBeDefined();
    expect(cookieHeader[0]).toContain("admin_session=");
    expect(cookieHeader[0]).toContain("HttpOnly");
  });

  it("should reject /session check without authentication", async () => {
    const res = await request(app).get("/api/v1/admin/auth/session");

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("should return active session when valid cookie is provided", async () => {
    // 1. Login to get cookie
    const loginRes = await request(app)
      .post("/api/v1/admin/auth/login")
      .send({ secret: env.OWNER_LOGIN_SECRET });

    const cookie = loginRes.headers["set-cookie"];

    // 2. Access session endpoint with cookie
    const sessionRes = await request(app)
      .get("/api/v1/admin/auth/session")
      .set("Cookie", cookie);

    expect(sessionRes.status).toBe(200);
    expect(sessionRes.body.data.authenticated).toBe(true);
    expect(sessionRes.body.data.admin.role).toBe("admin");
  });

  it("should clear cookie on logout", async () => {
    const res = await request(app).post("/api/v1/admin/auth/logout");

    expect(res.status).toBe(200);
    expect(res.body.data.authenticated).toBe(false);
  });
});
