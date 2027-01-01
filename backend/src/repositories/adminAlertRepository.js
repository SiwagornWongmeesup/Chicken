const { pool } = require("../db");

async function findShopAnnouncement() {
  const { rows } = await pool.query(
    `SELECT
       announcement_enabled,
       announcement_title,
       announcement_message,
       announcement_version,
       announcement_updated_at
     FROM shop_settings
     WHERE id = 1
     LIMIT 1`
  );
  return rows[0] || null;
}

async function updateShopAnnouncement({
  enabled,
  title,
  message,
  bumpVersion,
}) {
  const { rows } = await pool.query(
    `UPDATE shop_settings
     SET
       announcement_enabled = $1,
       announcement_title = $2,
       announcement_message = $3,
       announcement_version = CASE
         WHEN $4::boolean THEN announcement_version + 1
         ELSE announcement_version
       END,
       announcement_updated_at = NOW(),
       updated_at = NOW()
     WHERE id = 1
     RETURNING
       announcement_enabled,
       announcement_title,
       announcement_message,
       announcement_version,
       announcement_updated_at`,
    [Boolean(enabled), title || null, message || null, Boolean(bumpVersion)]
  );

  return rows[0] || null;
}

module.exports = {
  findShopAnnouncement,
  updateShopAnnouncement,
};
