import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { pool } from "../src/config/database.js";
import { logger } from "../src/utils/logger.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function runMigrations(): Promise<void> {
  const migrationsDir = path.resolve(__dirname, "../migrations");
  const files = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith(".sql"))
    .sort();

  logger.info({ count: files.length }, "Found migration files");

  const client = await pool.connect();
  try {
    // Create migrations tracker table if not exists
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    const { rows } = await client.query<{ version: string }>(
      "SELECT version FROM schema_migrations"
    );
    const appliedSet = new Set(rows.map((r) => r.version));

    for (const file of files) {
      if (appliedSet.has(file)) {
        logger.debug({ file }, "Migration already applied, skipping");
        continue;
      }

      logger.info({ file }, "Applying migration");
      const filePath = path.join(migrationsDir, file);
      const sql = fs.readFileSync(filePath, "utf-8");

      await client.query("BEGIN");
      try {
        await client.query(sql);
        await client.query(
          "INSERT INTO schema_migrations (version) VALUES ($1)",
          [file]
        );
        await client.query("COMMIT");
        logger.info({ file }, "Successfully applied migration");
      } catch (migrationErr) {
        await client.query("ROLLBACK");
        logger.error({ file, err: migrationErr }, "Failed to apply migration, rolled back");
        throw migrationErr;
      }
    }

    logger.info("All migrations completed successfully");
  } finally {
    client.release();
    await pool.end();
  }
}

runMigrations().catch((err) => {
  logger.error({ err }, "Migration script failed");
  process.exit(1);
});
