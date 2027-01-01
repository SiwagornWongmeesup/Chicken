const { pool } = require("../db");

async function findShopSettings() {
  const { rows } = await pool.query(
    `SELECT
       id,
       shop_name,
       tagline,
       hero_title,
       is_open,
       bank_name,
       bank_short_code,
       bank_account_number,
       bank_account_name,
       delivery_fee,
       updated_at
     FROM shop_settings
     WHERE id = 1
     LIMIT 1`
  );
  return rows[0] || null;
}

async function updateShopSettings({
  shopName,
  tagline,
  heroTitle,
  bankName,
  bankShortCode,
  bankAccountNumber,
  bankAccountName,
}) {
  const { rows } = await pool.query(
    `UPDATE shop_settings
     SET
       shop_name = $1,
       tagline = $2,
       hero_title = $3,
       bank_name = $4,
       bank_short_code = $5,
       bank_account_number = $6,
       bank_account_name = $7,
       updated_at = NOW()
     WHERE id = 1
     RETURNING
       id,
       shop_name,
       tagline,
       hero_title,
       is_open,
       bank_name,
       bank_short_code,
       bank_account_number,
       bank_account_name,
       delivery_fee,
       updated_at`,
    [
      shopName,
      tagline || null,
      heroTitle || null,
      bankName || null,
      bankShortCode || null,
      bankAccountNumber || null,
      bankAccountName || null,
    ]
  );
  return rows[0] || null;
}

async function updateShopOpenStatus(isOpen) {
  const { rows } = await pool.query(
    `UPDATE shop_settings
     SET
       is_open = $1,
       updated_at = NOW()
     WHERE id = 1
     RETURNING
       id,
       shop_name,
       tagline,
       hero_title,
       is_open,
       bank_name,
       bank_short_code,
       bank_account_number,
       bank_account_name,
       delivery_fee,
       updated_at`,
    [Boolean(isOpen)]
  );
  return rows[0] || null;
}

module.exports = {
  findShopSettings,
  updateShopSettings,
  updateShopOpenStatus,
};
