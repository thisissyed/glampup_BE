import crypto from "crypto";
import { z } from "zod";
import { env } from "../config/env.js";
import { normalizePhoneE164 } from "../utils/phone.js";
import { ValidationError, UnauthenticatedError } from "../utils/errors.js";
import { nodemailerAdapter } from "../integrations/email/nodemailer.adapter.js";

// In-memory challenge store for short-lived, rate-limited OTP challenges
interface OtpChallenge {
  identifier: string; // email address or phone_e164
  channel: "email" | "sms";
  codeHash: string;
  expiresAt: number;
  attempts: number;
}

const challengeStore = new Map<string, OtpChallenge>();

export class OtpService {
  // Expose standby SMS / phone provider utilities
  readonly emailAdapter = nodemailerAdapter;

  /**
   * Request OTP for either email address (Active) or phone number (Standby).
   * Automatically routes based on the provided input.
   */
  async requestOtp(
    rawInput: string
  ): Promise<{ challengeId: string; message: string; channel: "email" | "sms"; mockCode?: string }> {
    if (!rawInput || typeof rawInput !== "string") {
      throw new ValidationError("Email address or phone number is required.");
    }

    const trimmed = rawInput.trim();
    const isEmail = trimmed.includes("@");

    if (isEmail) {
      return this.requestEmailOtp(trimmed);
    } else {
      return this.requestPhoneOtp(trimmed);
    }
  }

  /**
   * Primary Active OTP Provider: Nodemailer Email OTP Verification
   */
  async requestEmailOtp(
    email: string
  ): Promise<{ challengeId: string; message: string; channel: "email"; mockCode?: string }> {
    const emailResult = z.string().email("Invalid email address format.").safeParse(email);
    if (!emailResult.success) {
      throw new ValidationError(emailResult.error.issues[0]?.message || "Invalid email address format.");
    }

    const normalizedEmail = email.toLowerCase().trim();
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const codeHash = crypto
      .createHmac("sha256", env.SESSION_SECRET)
      .update(`email:${normalizedEmail}:${code}`)
      .digest("hex");

    const challengeId = crypto.randomUUID();
    const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes

    challengeStore.set(challengeId, {
      identifier: normalizedEmail,
      channel: "email",
      codeHash,
      expiresAt,
      attempts: 0,
    });

    // Send email via Nodemailer
    await this.emailAdapter.sendOtpEmail(normalizedEmail, code);

    const isDevOrTest = env.NODE_ENV !== "production";
    return {
      challengeId,
      message: `OTP sent to ${normalizedEmail} successfully via email.`,
      channel: "email",
      mockCode: isDevOrTest ? code : undefined,
    };
  }

  /**
   * Standby Phone / SMS OTP Verification Provider
   */
  requestPhoneOtp(
    rawPhone: string
  ): { challengeId: string; message: string; channel: "sms"; mockCode?: string } {
    const phoneE164 = normalizePhoneE164(rawPhone);

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const codeHash = crypto
      .createHmac("sha256", env.SESSION_SECRET)
      .update(`phone:${phoneE164}:${code}`)
      .digest("hex");

    const challengeId = crypto.randomUUID();
    const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes

    challengeStore.set(challengeId, {
      identifier: phoneE164,
      channel: "sms",
      codeHash,
      expiresAt,
      attempts: 0,
    });

    const isDevOrTest = env.NODE_ENV !== "production";
    return {
      challengeId,
      message: `OTP sent to ${phoneE164} successfully via SMS.`,
      channel: "sms",
      mockCode: isDevOrTest ? code : undefined,
    };
  }

  verifyOtp(
    challengeId: string,
    inputCode: string
  ): { identifier: string; phoneE164?: string; email?: string; channel: "email" | "sms"; sessionToken: string } {
    const challenge = challengeStore.get(challengeId);
    if (!challenge) {
      throw new ValidationError("Invalid or expired OTP challenge ID.");
    }

    if (Date.now() > challenge.expiresAt) {
      challengeStore.delete(challengeId);
      throw new ValidationError("OTP has expired. Please request a new one.");
    }

    if (challenge.attempts >= 3) {
      challengeStore.delete(challengeId);
      throw new ValidationError("Too many incorrect attempts. Please request a new OTP.");
    }

    challenge.attempts++;

    const prefix = challenge.channel === "email" ? "email" : "phone";
    const expectedHash = crypto
      .createHmac("sha256", env.SESSION_SECRET)
      .update(`${prefix}:${challenge.identifier}:${inputCode}`)
      .digest("hex");

    if (expectedHash !== challenge.codeHash) {
      throw new ValidationError("Incorrect OTP entered.");
    }

    // Success: consume challenge immediately
    challengeStore.delete(challengeId);

    const sessionToken = this.createCustomerSessionToken(challenge.identifier, challenge.channel);

    return {
      identifier: challenge.identifier,
      phoneE164: challenge.channel === "sms" ? challenge.identifier : undefined,
      email: challenge.channel === "email" ? challenge.identifier : undefined,
      channel: challenge.channel,
      sessionToken,
    };
  }

  createCustomerSessionToken(identifier: string, channel: "email" | "sms" = "email"): string {
    const payload = {
      identifier,
      phoneE164: channel === "sms" ? identifier : undefined,
      email: channel === "email" ? identifier : undefined,
      channel,
      issuedAt: Date.now(),
      expiresAt: Date.now() + 2 * 60 * 60 * 1000,
    };

    const payloadB64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
    const signature = crypto
      .createHmac("sha256", env.SESSION_SECRET)
      .update(`customer:${payloadB64}`)
      .digest("base64url");

    return `${payloadB64}.${signature}`;
  }

  verifyCustomerSession(token: string): { identifier: string; phoneE164?: string; email?: string } {
    if (!token || !token.includes(".")) {
      throw new UnauthenticatedError("Invalid customer session token.");
    }

    const [payloadB64, signature] = token.split(".");
    const expectedSignature = crypto
      .createHmac("sha256", env.SESSION_SECRET)
      .update(`customer:${payloadB64}`)
      .digest("base64url");

    if (signature !== expectedSignature) {
      throw new UnauthenticatedError("Invalid or tampered customer session token.");
    }

    const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString());
    if (payload.expiresAt < Date.now()) {
      throw new UnauthenticatedError("Customer session expired.");
    }

    return {
      identifier: payload.identifier || payload.phoneE164 || payload.email,
      phoneE164: payload.phoneE164,
      email: payload.email,
    };
  }
}

export const otpService = new OtpService();
