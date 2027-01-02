const { Pool } = require("pg");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: Number(process.env.PG_POOL_MAX) || 15,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

// Prevent unhandled 'error' events on idle clients from crashing the Node.js process
pool.on("error", (err) => {
  console.error("[PostgreSQL Pool] Unexpected idle client error:", err.message);
});

module.exports = { pool };
