const { pool } = require("../db");

async function upsertSubscription({
  adminId,
  endpoint,
  p256dh,
  auth,
  userAgent,
}) {
  const { rows } = await pool.query(
    `INSERT INTO admin_push_subscriptions (
       admin_id,
       endpoint,
       p256dh,
       auth,
       user_agent
     )
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (endpoint)
     DO UPDATE SET
       admin_id = EXCLUDED.admin_id,
       p256dh = EXCLUDED.p256dh,
       auth = EXCLUDED.auth,
       user_agent = EXCLUDED.user_agent,
       updated_at = NOW()
     RETURNING id, admin_id, endpoint, created_at, updated_at`,
    [adminId, endpoint, p256dh, auth, userAgent || null]
  );

  return rows[0] || null;
}

async function deleteByEndpoint(endpoint) {
  const { rowCount } = await pool.query(
    `DELETE FROM admin_push_subscriptions
     WHERE endpoint = $1`,
    [endpoint]
  );
  return rowCount > 0;
}

async function deleteByEndpoints(endpoints) {
  if (!Array.isArray(endpoints) || endpoints.length === 0) return 0;
  const { rowCount } = await pool.query(
    `DELETE FROM admin_push_subscriptions
     WHERE endpoint = ANY($1::text[])`,
    [endpoints]
  );
  return rowCount || 0;
}

async function findAllSubscriptions() {
  const { rows } = await pool.query(
    `SELECT
       id,
       admin_id,
       endpoint,
       p256dh,
       auth
     FROM admin_push_subscriptions
     ORDER BY updated_at DESC`
  );
  return rows;
}

async function countSubscriptions() {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM admin_push_subscriptions`
  );
  return rows[0]?.total || 0;
}

module.exports = {
  upsertSubscription,
  deleteByEndpoint,
  deleteByEndpoints,
  findAllSubscriptions,
  countSubscriptions,
};
