import { describe, it, expect } from "vitest";
import { normalizePhoneE164 } from "../../src/utils/phone.js";
import { ValidationError } from "../../src/utils/errors.js";

describe("Phone Normalization Utility (normalizePhoneE164)", () => {
  it("should normalize valid 10-digit Indian numbers to E.164 (+91)", () => {
    expect(normalizePhoneE164("9876543210")).toBe("+919876543210");
    expect(normalizePhoneE164("8123456789")).toBe("+918123456789");
    expect(normalizePhoneE164("7000000001")).toBe("+917000000001");
    expect(normalizePhoneE164("6999999999")).toBe("+916999999999");
  });

  it("should handle spaces, dashes, dots, and brackets in Indian numbers", () => {
    expect(normalizePhoneE164("98765 43210")).toBe("+919876543210");
    expect(normalizePhoneE164("(98765)-43210")).toBe("+919876543210");
    expect(normalizePhoneE164("9876.543.210")).toBe("+919876543210");
  });

  it("should handle numbers prefixed with 0 or 91", () => {
    expect(normalizePhoneE164("09876543210")).toBe("+919876543210");
    expect(normalizePhoneE164("919876543210")).toBe("+919876543210");
  });

  it("should preserve valid E.164 international numbers", () => {
    expect(normalizePhoneE164("+14155552671")).toBe("+14155552671");
    expect(normalizePhoneE164("+447911123456")).toBe("+447911123456");
  });

  it("should throw ValidationError for invalid phone numbers", () => {
    expect(() => normalizePhoneE164("12345")).toThrow(ValidationError);
    expect(() => normalizePhoneE164("abcdefghij")).toThrow(ValidationError);
    expect(() => normalizePhoneE164("")).toThrow(ValidationError);
    expect(() => normalizePhoneE164("1234567890")).toThrow(ValidationError); // does not start with 6-9 for Indian 10-digit
  });
});
