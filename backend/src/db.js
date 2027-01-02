const { Pool } = require("pg");

function resolveSslConfig(connectionString) {
  const explicit = String(process.env.DATABASE_SSL || "").trim().toLowerCase();
  if (explicit === "false" || explicit === "0") return false;
  if (explicit === "true" || explicit === "1") {
    return { rejectUnauthorized: false };
  }

  const rawUrl = String(connectionString || "");
  const isLocal =
    rawUrl.includes("localhost") ||
    rawUrl.includes("127.0.0.1") ||
    rawUrl.includes("::1");
  const isCloudDb =
    rawUrl.includes("supabase.co") ||
    rawUrl.includes("supabase.com") ||
    rawUrl.includes("sslmode=require") ||
    (process.env.NODE_ENV === "production" && !isLocal);

  return isCloudDb ? { rejectUnauthorized: false } : false;
}

const connectionString = String(process.env.DATABASE_URL || "")
  .trim()
  .replace(/^['"]+|['"]+$/g, "");
const isServerless = Boolean(process.env.VERCEL);

const pool = new Pool({
  connectionString,
  ssl: resolveSslConfig(connectionString),
  max: Number(process.env.PG_POOL_MAX) || (isServerless ? 2 : 15),
  idleTimeoutMillis: isServerless ? 5_000 : 30_000,
  connectionTimeoutMillis: 10_000,
});

// Prevent unhandled 'error' events on idle clients from crashing the Node.js process
pool.on("error", (err) => {
  console.error("[PostgreSQL Pool] Unexpected idle client error:", err.message);
});

module.exports = { pool };
