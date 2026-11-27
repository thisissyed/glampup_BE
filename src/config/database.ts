import "./dns.js";
import pg from "pg";
import { env } from "./env.js";
import { logger } from "../utils/logger.js";

const { Pool } = pg;

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
  ssl: env.DATABASE_URL.includes("sslmode=require") || env.NODE_ENV === "production"
    ? { rejectUnauthorized: false }
    : undefined,
});

pool.on("error", (err) => {
  logger.error({ err }, "Unexpected error on idle PostgreSQL client");
});

export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    const client = await pool.connect();
    try {
      await client.query("SELECT 1");
      return true;
    } finally {
      client.release();
    }
  } catch (error) {
    logger.error({ err: error }, "Database health check failed");
    return false;
  }
}

export async function closePool(): Promise<void> {
  await pool.end();
  logger.info("PostgreSQL pool has been drained and closed");
}
