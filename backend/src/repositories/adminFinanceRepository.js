const { pool } = require("../db");

async function getOnlineOrderDailyRevenue({ startDate, endDate }) {
  const { rows } = await pool.query(
    `SELECT
       TO_CHAR(order_date, 'YYYY-MM-DD') AS order_date,
       COUNT(*)::int AS order_count,
       COALESCE(SUM(total_amount), 0)::numeric AS total_revenue,
       MAX(created_at) AS latest_order_at
     FROM orders
     WHERE order_date BETWEEN $1::date AND $2::date
       AND status IN ('preparing', 'ready', 'delivering', 'completed')
     GROUP BY order_date
     ORDER BY order_date ASC`,
    [startDate, endDate]
  );

  return rows;
}

async function getFinanceDailyTotals({ startDate, endDate }) {
  const { rows } = await pool.query(
    `SELECT
       TO_CHAR(transaction_date, 'YYYY-MM-DD') AS transaction_date,
       COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0)::numeric AS manual_income,
       COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0)::numeric AS total_expense,
       COALESCE(SUM(amount) FILTER (WHERE type = 'expense' AND category = 'วัตถุดิบ'), 0)::numeric AS ingredient_expense
     FROM finance_transactions
     WHERE transaction_date BETWEEN $1::date AND $2::date
     GROUP BY transaction_date
     ORDER BY transaction_date ASC`,
    [startDate, endDate]
  );

  return rows;
}

async function findTransactionsByDateRange({ startDate, endDate }) {
  const { rows } = await pool.query(
    `SELECT
       id,
       TO_CHAR(transaction_date, 'YYYY-MM-DD') AS transaction_date,
       type,
       category,
       title,
       amount,
       created_at
     FROM finance_transactions
     WHERE transaction_date BETWEEN $1::date AND $2::date
     ORDER BY transaction_date DESC, created_at DESC, id DESC`,
    [startDate, endDate]
  );

  return rows;
}

async function findAllMenusWithCost() {
  const { rows } = await pool.query(
    `SELECT
       m.id,
       m.name,
       m.price,
       m.cost_price,
       m.image_url,
       m.is_available,
       c.name AS category_name
     FROM menu_items m
     LEFT JOIN categories c ON c.id = m.category_id
     ORDER BY COALESCE(c.sort_order, 999) ASC, m.sort_order ASC, m.id ASC`
  );

  return rows;
}

async function getMenuSoldQuantitiesByDateRange({ startDate, endDate }) {
  const { rows } = await pool.query(
    `SELECT
       oi.menu_item_id,
       COALESCE(SUM(oi.quantity), 0)::int AS sold_quantity,
       COALESCE(SUM(oi.line_total), 0)::numeric AS sold_sales
     FROM order_items oi
     INNER JOIN orders o ON o.id = oi.order_id
     WHERE o.order_date BETWEEN $1::date AND $2::date
       AND o.status IN ('preparing', 'ready', 'delivering', 'completed')
       AND oi.menu_item_id IS NOT NULL
     GROUP BY oi.menu_item_id`,
    [startDate, endDate]
  );

  return rows;
}

async function createTransaction({
  transactionDate,
  type,
  category,
  title,
  amount,
}) {
  const { rows } = await pool.query(
    `INSERT INTO finance_transactions (
       transaction_date,
       type,
       category,
       title,
       amount
     )
     VALUES ($1::date, $2, $3, $4, $5)
     RETURNING
       id,
       TO_CHAR(transaction_date, 'YYYY-MM-DD') AS transaction_date,
       type,
       category,
       title,
       amount,
       created_at`,
    [transactionDate, type, category, title, amount]
  );

  return rows[0] || null;
}

async function deleteTransactionById(transactionId) {
  const { rows } = await pool.query(
    `DELETE FROM finance_transactions
     WHERE id = $1
     RETURNING id`,
    [transactionId]
  );

  return rows[0] || null;
}

async function updateMenuCostPrice(menuItemId, costPrice) {
  const { rows } = await pool.query(
    `UPDATE menu_items
     SET
       cost_price = $2,
       updated_at = NOW()
     WHERE id = $1
     RETURNING
       id,
       name,
       price,
       cost_price,
       image_url,
       is_available`,
    [menuItemId, costPrice]
  );

  return rows[0] || null;
}

module.exports = {
  getOnlineOrderDailyRevenue,
  getFinanceDailyTotals,
  findTransactionsByDateRange,
  findAllMenusWithCost,
  getMenuSoldQuantitiesByDateRange,
  createTransaction,
  deleteTransactionById,
  updateMenuCostPrice,
};
