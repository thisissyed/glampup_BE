import { app } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./utils/logger.js";
import { closePool } from "./config/database.js";
import { startQuotationExpiryWorker, stopQuotationExpiryWorker } from "./jobs/quote-expiry.worker.js";

const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, env: env.NODE_ENV }, "Glamup API server started");
  // Start background quotation expiry job
  startQuotationExpiryWorker(60000);
});

async function shutdown(signal: string): Promise<void> {
  logger.info({ signal }, "Shutdown signal received. Starting graceful shutdown...");
  stopQuotationExpiryWorker();

  server.close(async () => {
    logger.info("HTTP server closed.");
    try {
      await closePool();
      logger.info("Database pool closed. Process terminating cleanly.");
      process.exit(0);
    } catch (err) {
      logger.error({ err }, "Error occurred during pool closing.");
      process.exit(1);
    }
  });

  // Force close after 10 seconds if graceful shutdown hangs
  setTimeout(() => {
    logger.error("Graceful shutdown timeout exceeded. Forcing termination.");
    process.exit(1);
  }, 10000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
