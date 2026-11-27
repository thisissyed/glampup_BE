import crypto from "crypto";
import { env } from "../config/env.js";

/**
 * Generates a high-entropy, random booking access token returned only once to guest.
 */
export function generateBookingAccessToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

/**
 * Computes HMAC-SHA256 hash of access token for secure database storage.
 */
export function hashToken(token: string): string {
  return crypto
    .createHmac("sha256", env.SESSION_SECRET)
    .update(token)
    .digest("hex");
}

/**
 * Timing-safe comparison of provided token hash with stored hash.
 */
export function verifyToken(token: string, storedHash: string): boolean {
  try {
    const computedHash = hashToken(token);
    const a = Buffer.from(computedHash, "hex");
    const b = Buffer.from(storedHash, "hex");
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
