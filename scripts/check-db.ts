import { pool } from "../src/config/database.js";

async function main() {
  const res = await pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name;");
  console.log("Tables:", res.rows.map(r => r.table_name));
  for (const t of res.rows.map(r => r.table_name)) {
    const c = await pool.query(`SELECT count(*) FROM "${t}"`);
    console.log(`${t}: ${c.rows[0].count} rows`);
  }
  await pool.end();
}

main().catch(console.error);
