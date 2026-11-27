import { quotationExpiryService } from "../services/quotation-expiry.service.js";
import { logger } from "../utils/logger.js";

let expiryInterval: NodeJS.Timeout | null = null;
let isRunning = false;

export function startQuotationExpiryWorker(intervalMs = 60000): void {
  if (expiryInterval) return;

  logger.info({ intervalMs }, "Starting background quotation expiry worker");

  // Run initial check
  runExpiryCycle();

  expiryInterval = setInterval(runExpiryCycle, intervalMs);
  expiryInterval.unref(); // Don't block event loop from terminating
}

export function stopQuotationExpiryWorker(): void {
  if (expiryInterval) {
    clearInterval(expiryInterval);
    expiryInterval = null;
    logger.info("Background quotation expiry worker stopped");
  }
}

async function runExpiryCycle(): Promise<void> {
  if (isRunning) return; // Prevent concurrent overlapping executions
  isRunning = true;

  try {
    await quotationExpiryService.expireOverdueQuotations();
  } catch (err: any) {
    if (err?.code === "ENOTFOUND") {
      logger.warn(
        { hostname: err.hostname },
        "Database host is unreachable (DNS ENOTFOUND). Please verify your Neon connection string in .env"
      );
    } else {
      logger.error({ err }, "Unhandled error during quotation expiry background cycle");
    }
  } finally {
    isRunning = false;
  }
}
