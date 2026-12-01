import { pool } from "../src/config/database.js";
import { hashPassword } from "../src/services/auth.service.js";
import { logger } from "../src/utils/logger.js";
import { env } from "../src/config/env.js";

async function resetAndSeedAdmin(): Promise<void> {
  const client = await pool.connect();
  try {
    logger.info("Starting complete database reset...");

    // 1. Ensure migrations / schema tables exist
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    // Ensure admins table exists
    await client.query(`
      CREATE TABLE IF NOT EXISTS admins (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        name TEXT NOT NULL DEFAULT 'Rumsha',
        role TEXT NOT NULL DEFAULT 'admin',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_admins_email ON admins(email);
    `);

    await client.query("BEGIN");

    // 2. Dynamically clear all existing data from all public tables (except schema_migrations)
    logger.info("Cleaning all database tables before seeding...");
    const { rows: tableRows } = await client.query<{ table_name: string }>(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_type = 'BASE TABLE'
        AND table_name <> 'schema_migrations'
      ORDER BY table_name;
    `);

    if (tableRows.length > 0) {
      const quotedTables = tableRows
        .map((r) => `"${r.table_name.replace(/"/g, '""')}"`)
        .join(", ");
      await client.query(`TRUNCATE TABLE ${quotedTables} RESTART IDENTITY CASCADE;`);
      logger.info({ tables: tableRows.map((r) => r.table_name) }, "Truncated all application tables");
    }

    // 3. Insert single master business identity
    const businessId = "00000000-0000-0000-0000-000000000001";
    await client.query(`
      INSERT INTO businesses (id, name, slug, is_active)
      VALUES ($1, 'Rumsha', 'rumsha-syed', true);
    `, [businessId]);

    // 4. Insert business settings
    await client.query(`
      INSERT INTO business_settings (
        business_id,
        timezone,
        phone,
        email,
        service_area_label,
        travel_fee_policy,
        upi_id,
        cancellation_policy,
        verification_reminder_hours
      ) VALUES (
        $1,
        'Asia/Kolkata',
        '+919820012345',
        'rs0256346@gmail.com',
        'Mumbai & Destination Weddings',
        '{}'::jsonb,
        'rumsha@upi',
        'Advance deposit is non-refundable if canceled within 48 hours of event.',
        24
      );
    `, [businessId]);

    // 5. Insert single admin credentials
    const adminEmail = "rs0256346@gmail.com";
    const adminPassword = env.OWNER_LOGIN_SECRET || "rumsha_owner_secure_secret_2026";
    const passwordHash = hashPassword(adminPassword);

    await client.query(`
      INSERT INTO admins (
        id,
        business_id,
        email,
        password_hash,
        name,
        role
      ) VALUES (
        '00000000-0000-0000-0000-000000000002',
        $1,
        $2,
        $3,
        'Rumsha',
        'admin'
      );
    `, [businessId, adminEmail, passwordHash]);

    await client.query("COMMIT");

    logger.info("=================================================");
    logger.info("✅ Database cleared & admin seeder complete!");
    logger.info("=================================================");
    logger.info(`Admin Email:    ${adminEmail}`);
    logger.info(`Admin Password: ${adminPassword}`);
    logger.info("Database state: 0 dummy services, 0 dummy bookings, 0 dummy content.");
    logger.info("=================================================");
  } catch (err) {
    await client.query("ROLLBACK");
    logger.error({ err }, "❌ Database reset and seed failed");
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

resetAndSeedAdmin().catch((err) => {
  console.error("Failed to reset and seed admin:", err);
  process.exit(1);
});
