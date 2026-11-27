import crypto from "crypto";
import { env } from "../config/env.js";
import { UnauthenticatedError } from "../utils/errors.js";

export interface AdminSession {
  role: "admin";
  issuedAt: number;
  expiresAt: number;
}

export class AuthService {
  private readonly sessionDurationMs = 24 * 60 * 60 * 1000; // 24 hours

  authenticateOwner(secret: string): string {
    if (!secret || typeof secret !== "string") {
      throw new UnauthenticatedError("Login secret is required.");
    }

    const expectedBuffer = Buffer.from(env.OWNER_LOGIN_SECRET);
    const providedBuffer = Buffer.from(secret);

    if (expectedBuffer.length !== providedBuffer.length || !crypto.timingSafeEqual(expectedBuffer, providedBuffer)) {
      throw new UnauthenticatedError("Invalid owner login credentials.");
    }

    return this.createAdminSessionToken();
  }

  createAdminSessionToken(): string {
    const now = Date.now();
    const payload: AdminSession = {
      role: "admin",
      issuedAt: now,
      expiresAt: now + this.sessionDurationMs,
    };

    const payloadB64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
    const signature = crypto
      .createHmac("sha256", env.SESSION_SECRET)
      .update(payloadB64)
      .digest("base64url");

    return `${payloadB64}.${signature}`;
  }

  verifyAdminSessionToken(token: string): AdminSession {
    if (!token || typeof token !== "string" || !token.includes(".")) {
      throw new UnauthenticatedError("Invalid session token format.");
    }

    const [payloadB64, signature] = token.split(".");
    if (!payloadB64 || !signature) {
      throw new UnauthenticatedError("Malformed session token.");
    }

    const expectedSignature = crypto
      .createHmac("sha256", env.SESSION_SECRET)
      .update(payloadB64)
      .digest("base64url");

    const sigA = Buffer.from(signature);
    const sigB = Buffer.from(expectedSignature);

    if (sigA.length !== sigB.length || !crypto.timingSafeEqual(sigA, sigB)) {
      throw new UnauthenticatedError("Invalid or tampered session token.");
    }

    try {
      const payload: AdminSession = JSON.parse(Buffer.from(payloadB64, "base64url").toString());
      if (payload.role !== "admin") {
        throw new UnauthenticatedError("Unauthorized session role.");
      }
      if (payload.expiresAt < Date.now()) {
        throw new UnauthenticatedError("Session has expired. Please log in again.");
      }
      return payload;
    } catch {
      throw new UnauthenticatedError("Failed to parse session payload.");
    }
  }
}

export const authService = new AuthService();
