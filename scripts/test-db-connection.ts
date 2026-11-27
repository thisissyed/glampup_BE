import dns from "dns";
import dnsPromises from "dns/promises";
import net from "net";
import pg from "pg";
import dotenv from "dotenv";

dotenv.config();

const dbUrl = process.env.DATABASE_URL || "";

console.log("--------------------------------------------------");
console.log("Neon DB Diagnostics Check");
console.log("--------------------------------------------------");
console.log("Raw DATABASE_URL (redacted):", dbUrl.replace(/:[^:@]+@/, ":****@"));

if (!dbUrl) {
  console.error("ERROR: DATABASE_URL is empty in .env");
  process.exit(1);
}

let host = "";
let port = 5432;
try {
  const urlObj = new URL(dbUrl);
  host = urlObj.hostname;
  port = parseInt(urlObj.port || "5432", 10);
  console.log(`Parsed Hostname: "${host}"`);
  console.log(`Parsed Port: ${port}`);
} catch (err: any) {
  console.error("Failed to parse DATABASE_URL:", err.message);
  process.exit(1);
}

async function runDiagnostics() {
  console.log("\n1. Testing Default OS DNS Resolution (dns.lookup):", host);
  try {
    const lookupResult = await dnsPromises.lookup(host);
    console.log(`  -> SUCCESS! OS Resolved to: ${lookupResult.address}`);
  } catch (err: any) {
    console.error(`  -> OS DNS FAILED: ${err.message}`);
  }

  console.log("\n2. Testing Public DNS Resolution (Google 8.8.8.8 / Cloudflare 1.1.1.1)...");
  const resolver = new dns.promises.Resolver();
  resolver.setServers(["8.8.8.8", "1.1.1.1"]);
  let resolvedIps: string[] = [];
  try {
    resolvedIps = await resolver.resolve4(host);
    console.log(`  -> SUCCESS with Public DNS! Resolved to: ${resolvedIps.join(", ")}`);
  } catch (err: any) {
    console.error(`  -> Public DNS resolve4 failed: ${err.message}`);
  }

  console.log(`\n3. Testing PostgreSQL Connection using monkeypatched dns.lookup (8.8.8.8)...`);
  const originalLookup = dns.lookup;
  // @ts-ignore
  dns.lookup = (hostname: string, options: any, callback?: any) => {
    let cb = typeof options === "function" ? options : callback;
    let opts = typeof options === "object" ? options : {};

    if (hostname.includes("neon.tech")) {
      resolver.resolve4(hostname)
        .then((addresses) => {
          if (addresses && addresses.length > 0) {
            if (opts.all) {
              cb(null, addresses.map(a => ({ address: a, family: 4 })));
            } else {
              cb(null, addresses[0], 4);
            }
          } else {
            originalLookup(hostname, options, callback);
          }
        })
        .catch(() => originalLookup(hostname, options, callback));
    } else {
      originalLookup(hostname, options, callback);
    }
  };

  const client = new pg.Client({
    connectionString: dbUrl,
    ssl: { rejectUnauthorized: false },
  });

  try {
    await client.connect();
    console.log("  -> SUCCESS! PostgreSQL authenticated and connected to Neon!");
    const res = await client.query("SELECT version(), current_database(), current_user;");
    console.log("  -> DB Info:", res.rows[0]);
    await client.end();
  } catch (err: any) {
    console.error("  -> PostgreSQL connection failed:", err.message);
  }

  console.log("--------------------------------------------------");
}

runDiagnostics();
