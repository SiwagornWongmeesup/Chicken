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
       announcement_enabled,
       announcement_title,
       announcement_message,
       announcement_version,
       announcement_updated_at,
       updated_at
     FROM shop_settings
     WHERE id = 1
     LIMIT 1`
  );
  return rows[0] || null;
}

async function countActiveQueueByDate(orderDate) {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS active_queue_count
     FROM orders
     WHERE order_date = $1
       AND status IN ('pending', 'preparing')`,
    [orderDate]
  );
  return rows[0]?.active_queue_count || 0;
}

async function findActiveCategories() {
  const { rows } = await pool.query(
    `SELECT
       id,
       name,
       sort_order,
       is_active
     FROM categories
     WHERE is_active = TRUE
     ORDER BY sort_order ASC, id ASC`
  );
  return rows;
}

async function findMenuItemsByCategoryIds(categoryIds) {
  if (!categoryIds.length) return [];

  const { rows } = await pool.query(
    `SELECT
       id,
       category_id,
       name,
       description,
       price,
       image_url,
       badge,
       is_available,
       sort_order
     FROM menu_items
     WHERE category_id = ANY($1::bigint[])
     ORDER BY sort_order ASC, id ASC`,
    [categoryIds]
  );
  return rows;
}

async function findOptionGroupsByMenuItemIds(menuItemIds) {
  if (!menuItemIds.length) return [];

  const { rows } = await pool.query(
    `SELECT
       id,
       menu_item_id,
       name,
       is_required,
       selection_type,
       min_selections,
       max_selections,
       sort_order
     FROM menu_option_groups
     WHERE menu_item_id = ANY($1::bigint[])
     ORDER BY sort_order ASC, id ASC`,
    [menuItemIds]
  );
  return rows;
}

async function findOptionsByGroupIds(groupIds) {
  if (!groupIds.length) return [];

  const { rows } = await pool.query(
    `SELECT
       id,
       group_id,
       name,
       extra_price,
       allow_quantity,
       unit_label,
       is_exclusive,
       is_available,
       sort_order
     FROM menu_options
     WHERE group_id = ANY($1::bigint[])
     ORDER BY sort_order ASC, id ASC`,
    [groupIds]
  );
  return rows;
}

module.exports = {
  findShopSettings,
  countActiveQueueByDate,
  findActiveCategories,
  findMenuItemsByCategoryIds,
  findOptionGroupsByMenuItemIds,
  findOptionsByGroupIds,
};
