import { describe, it, expect, vi, beforeEach } from "vitest";
import { quotationExpiryService } from "../../src/services/quotation-expiry.service.js";
import { pool } from "../../src/config/database.js";

describe("Quotation Expiry Worker (QuotationExpiryService)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("should select and expire overdue awaiting_advance bookings", async () => {
    const mockClient = {
      query: vi.fn(),
      release: vi.fn(),
    };

    vi.spyOn(pool, "connect").mockResolvedValue(mockClient as any);

    // Mock query responses: BEGIN, SELECT, UPDATE, COMMIT
    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({
        rows: [
          {
            id: "b0000000-0000-0000-0000-000000000001",
            status: "awaiting_advance",
            payment_deadline: new Date(Date.now() - 3600000), // 1 hour ago
          },
        ],
      }) // SELECT
      .mockResolvedValueOnce({}) // UPDATE
      .mockResolvedValueOnce({}); // COMMIT

    const result = await quotationExpiryService.expireOverdueQuotations();

    expect(result.expiredCount).toBe(1);
    expect(result.expiredBookingIds).toContain("b0000000-0000-0000-0000-000000000001");
    expect(mockClient.release).toHaveBeenCalled();
  });

  it("should be idempotent when no bookings are overdue", async () => {
    const mockClient = {
      query: vi.fn(),
      release: vi.fn(),
    };

    vi.spyOn(pool, "connect").mockResolvedValue(mockClient as any);

    mockClient.query
      .mockResolvedValueOnce({}) // BEGIN
      .mockResolvedValueOnce({ rows: [] }) // SELECT
      .mockResolvedValueOnce({}); // COMMIT

    const result = await quotationExpiryService.expireOverdueQuotations();

    expect(result.expiredCount).toBe(0);
    expect(result.expiredBookingIds).toHaveLength(0);
  });
});
