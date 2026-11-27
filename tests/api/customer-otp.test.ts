import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { app } from "../../src/app.js";
import { pool } from "../../src/config/database.js";
import { otpService } from "../../src/services/otp.service.js";

describe("Customer OTP & Bookings API Endpoints", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe("POST /api/v1/auth/otp/request", () => {
    it("should reject request with missing phone (400 VALIDATION_ERROR)", async () => {
      const res = await request(app)
        .post("/api/v1/auth/otp/request")
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("should reject invalid non-phone input (400 VALIDATION_ERROR)", async () => {
      const res = await request(app)
        .post("/api/v1/auth/otp/request")
        .send({ phone: "not-a-phone-number" });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("should issue challenge for a valid 10-digit Indian phone (standby)", async () => {
      const res = await request(app)
        .post("/api/v1/auth/otp/request")
        .send({ phone: "9876543210" });

      expect(res.status).toBe(200);
      expect(res.body.data.challengeId).toBeDefined();
      expect(res.body.data.channel).toBe("sms");
      expect(res.body.data.message).toContain("OTP sent");
      expect(res.body.data.mockCode).toBeDefined();
    });

    it("should issue challenge and send OTP via email with Nodemailer (active)", async () => {
      const res = await request(app)
        .post("/api/v1/auth/otp/request")
        .send({ email: "ananya.client@example.com" });

      expect(res.status).toBe(200);
      expect(res.body.data.challengeId).toBeDefined();
      expect(res.body.data.channel).toBe("email");
      expect(res.body.data.message).toContain("OTP sent to ananya.client@example.com");
      expect(res.body.data.mockCode).toBeDefined();
    });
  });

  describe("POST /api/v1/auth/otp/verify", () => {
    it("should reject verification with invalid challengeId (400 VALIDATION_ERROR)", async () => {
      const res = await request(app)
        .post("/api/v1/auth/otp/verify")
        .send({
          challengeId: "invalid-challenge-uuid",
          code: "123456",
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("should reject incorrect verification code (400 VALIDATION_ERROR)", async () => {
      // 1. Request OTP
      const reqRes = await request(app)
        .post("/api/v1/auth/otp/request")
        .send({ phone: "+919876543211" });

      const challengeId = reqRes.body.data.challengeId;

      // 2. Submit wrong code
      const verifyRes = await request(app)
        .post("/api/v1/auth/otp/verify")
        .send({
          challengeId,
          code: "000000",
        });

      expect(verifyRes.status).toBe(400);
      expect(verifyRes.body.error.code).toBe("VALIDATION_ERROR");
      expect(verifyRes.body.error.message).toContain("Incorrect OTP");
    });

    it("should verify successfully with correct code and set customer_session cookie", async () => {
      // 1. Request OTP
      const reqRes = await request(app)
        .post("/api/v1/auth/otp/request")
        .send({ phone: "+919876543212" });

      const { challengeId, mockCode } = reqRes.body.data;

      // 2. Verify with mockCode
      const verifyRes = await request(app)
        .post("/api/v1/auth/otp/verify")
        .send({
          challengeId,
          code: mockCode,
        });

      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body.data.phoneE164).toBe("+919876543212");
      expect(verifyRes.body.data.sessionToken).toBeDefined();

      const cookieHeader = verifyRes.headers["set-cookie"];
      expect(cookieHeader).toBeDefined();
      expect(cookieHeader[0]).toContain("customer_session=");
      expect(cookieHeader[0]).toContain("HttpOnly");
    });

    it("should verify email OTP successfully with correct code and issue session", async () => {
      // 1. Request OTP via email
      const reqRes = await request(app)
        .post("/api/v1/auth/otp/request")
        .send({ email: "priya.wedding@example.com" });

      const { challengeId, mockCode } = reqRes.body.data;

      // 2. Verify with mockCode
      const verifyRes = await request(app)
        .post("/api/v1/auth/otp/verify")
        .send({
          challengeId,
          code: mockCode,
        });

      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body.data.email).toBe("priya.wedding@example.com");
      expect(verifyRes.body.data.channel).toBe("email");
      expect(verifyRes.body.data.sessionToken).toBeDefined();

      const cookieHeader = verifyRes.headers["set-cookie"];
      expect(cookieHeader).toBeDefined();
      expect(cookieHeader[0]).toContain("customer_session=");
    });
  });

  describe("GET /api/v1/customer/bookings", () => {
    it("should reject unauthenticated request without session cookie or bearer token", async () => {
      const res = await request(app).get("/api/v1/customer/bookings");

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe("UNAUTHENTICATED");
    });

    it("should reject request with tampered token", async () => {
      const res = await request(app)
        .get("/api/v1/customer/bookings")
        .set("Authorization", "Bearer invalid.token.tampered");

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe("UNAUTHENTICATED");
    });

    it("should return booking list when authenticated via session cookie", async () => {
      // 1. Authenticate via OTP
      const reqRes = await request(app)
        .post("/api/v1/auth/otp/request")
        .send({ phone: "+919876543213" });

      const { challengeId, mockCode } = reqRes.body.data;

      const verifyRes = await request(app)
        .post("/api/v1/auth/otp/verify")
        .send({ challengeId, code: mockCode });

      const cookie = verifyRes.headers["set-cookie"];

      // 2. Mock pool query response
      vi.spyOn(pool, "query").mockResolvedValueOnce({
        rows: [
          {
            id: "b0000000-0000-0000-0000-000000000099",
            status: "confirmed",
            event_starts_at: "2027-02-14T10:00:00.000Z",
            event_ends_at: "2027-02-14T13:00:00.000Z",
            service_name_snapshot: "Bridal HD Makeup",
            quoted_total: "15000.00",
            advance_required: "5000.00",
            balance_due: "10000.00",
            created_at: "2027-01-01T00:00:00.000Z",
          },
        ],
        command: "SELECT",
        rowCount: 1,
        oid: 0,
        fields: [],
      } as any);

      // 3. Fetch customer bookings with cookie
      const res = await request(app)
        .get("/api/v1/customer/bookings")
        .set("Cookie", cookie);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].id).toBe("b0000000-0000-0000-0000-000000000099");
      expect(res.body.data[0].status).toBe("confirmed");
      expect(res.body.meta.total).toBe(1);
    });

    it("should return booking list when authenticated via Authorization header Bearer token", async () => {
      const sessionToken = otpService.createCustomerSessionToken("+919876543214");

      vi.spyOn(pool, "query").mockResolvedValueOnce({
        rows: [],
        command: "SELECT",
        rowCount: 0,
        oid: 0,
        fields: [],
      } as any);

      const res = await request(app)
        .get("/api/v1/customer/bookings")
        .set("Authorization", `Bearer ${sessionToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(0);
      expect(res.body.meta.total).toBe(0);
    });
  });
});
