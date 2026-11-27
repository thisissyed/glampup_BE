import { describe, it, expect } from "vitest";
import { generateBookingAccessToken, hashToken, verifyToken } from "../../src/utils/tokens.js";

describe("Token & Security Utility (tokens.ts)", () => {
  it("should generate a 64-character high-entropy hex token", () => {
    const token1 = generateBookingAccessToken();
    const token2 = generateBookingAccessToken();

    expect(token1).toHaveLength(64);
    expect(token2).toHaveLength(64);
    expect(token1).not.toBe(token2);
  });

  it("should reliably hash and verify tokens", () => {
    const token = generateBookingAccessToken();
    const hash = hashToken(token);

    expect(hash).toHaveLength(64);
    expect(verifyToken(token, hash)).toBe(true);
    expect(verifyToken("invalid-token", hash)).toBe(false);
  });
});
