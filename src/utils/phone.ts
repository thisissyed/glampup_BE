import { ValidationError } from "./errors.js";

/**
 * Normalizes phone numbers to standard E.164 format.
 * Default country is India (+91) if 10-digit number is provided.
 */
export function normalizePhoneE164(rawPhone: string): string {
  if (!rawPhone || typeof rawPhone !== "string") {
    throw new ValidationError("Phone number is required.");
  }

  // Remove whitespace, dashes, parentheses, dots
  let cleaned = rawPhone.replace(/[\s\-\(\)\.]/g, "");

  // If already starts with '+', validate digits
  if (cleaned.startsWith("+")) {
    const digitsOnly = cleaned.slice(1);
    if (!/^\d{7,15}$/.test(digitsOnly)) {
      throw new ValidationError("Invalid international phone number format.");
    }
    return cleaned;
  }

  // If starts with 00 (common international prefix), replace with +
  if (cleaned.startsWith("00")) {
    cleaned = "+" + cleaned.slice(2);
    return normalizePhoneE164(cleaned);
  }

  // If starts with 0, remove trunk prefix
  if (cleaned.startsWith("0")) {
    cleaned = cleaned.slice(1);
  }

  // If 10 digits, default to India (+91)
  if (/^[6-9]\d{9}$/.test(cleaned)) {
    return `+91${cleaned}`;
  }

  // If 12 digits starting with 91
  if (/^91[6-9]\d{9}$/.test(cleaned)) {
    return `+${cleaned}`;
  }

  throw new ValidationError("Invalid phone number format. Please provide a valid 10-digit Indian phone or E.164 international format.");
}
