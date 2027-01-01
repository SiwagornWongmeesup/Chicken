const { pool } = require("../db");

async function getOrderSummaryByDateRange({ startDate, endDate }) {
  const { rows } = await pool.query(
    `SELECT
       COUNT(*)::int AS total_orders,
       COUNT(*) FILTER (WHERE status IN ('preparing', 'ready', 'delivering', 'completed'))::int AS confirmed_orders,
       COUNT(*) FILTER (WHERE status = 'completed')::int AS completed_orders,
       COUNT(*) FILTER (WHERE status = 'pending')::int AS pending_orders,
       COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled_orders,
       COALESCE(SUM(total_amount) FILTER (WHERE status IN ('preparing', 'ready', 'delivering', 'completed')), 0)::numeric AS total_revenue,
       COALESCE(SUM(subtotal_amount) FILTER (WHERE status IN ('preparing', 'ready', 'delivering', 'completed')), 0)::numeric AS subtotal_revenue,
       COALESCE(SUM(delivery_fee) FILTER (WHERE status IN ('preparing', 'ready', 'delivering', 'completed')), 0)::numeric AS delivery_fee_revenue,
       COALESCE(SUM(total_amount) FILTER (WHERE status = 'pending'), 0)::numeric AS pending_revenue,
       COUNT(review_rating)::int AS review_count,
       COALESCE(ROUND(AVG(review_rating)::numeric, 2), 0)::numeric AS avg_rating
     FROM orders
     WHERE order_date BETWEEN $1::date AND $2::date`,
    [startDate, endDate]
  );

  return rows[0] || null;
}

async function getDailyOrderSeriesByDateRange({ startDate, endDate }) {
  const { rows } = await pool.query(
    `SELECT
       TO_CHAR(order_date, 'YYYY-MM-DD') AS order_date,
       COUNT(*) FILTER (WHERE status IN ('preparing', 'ready', 'delivering', 'completed'))::int AS confirmed_orders,
       COUNT(*) FILTER (WHERE status = 'completed')::int AS completed_orders,
       COUNT(*) FILTER (WHERE status = 'pending')::int AS pending_orders,
       COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled_orders,
       COALESCE(SUM(total_amount) FILTER (WHERE status IN ('preparing', 'ready', 'delivering', 'completed')), 0)::numeric AS total_revenue,
       COALESCE(SUM(subtotal_amount) FILTER (WHERE status IN ('preparing', 'ready', 'delivering', 'completed')), 0)::numeric AS subtotal_revenue,
       COALESCE(SUM(delivery_fee) FILTER (WHERE status IN ('preparing', 'ready', 'delivering', 'completed')), 0)::numeric AS delivery_fee_revenue
     FROM orders
     WHERE order_date BETWEEN $1::date AND $2::date
     GROUP BY order_date
     ORDER BY order_date ASC`,
    [startDate, endDate]
  );

  return rows;
}

async function getDailyItemQuantitiesByDateRange({ startDate, endDate }) {
  const { rows } = await pool.query(
    `SELECT
       TO_CHAR(o.order_date, 'YYYY-MM-DD') AS order_date,
       COALESCE(SUM(oi.quantity), 0)::int AS total_items_sold
     FROM order_items oi
     INNER JOIN orders o ON o.id = oi.order_id
     WHERE o.order_date BETWEEN $1::date AND $2::date
       AND o.status IN ('preparing', 'ready', 'delivering', 'completed')
     GROUP BY o.order_date
     ORDER BY o.order_date ASC`,
    [startDate, endDate]
  );

  return rows;
}

async function getTopMenuSalesByDateRange({ startDate, endDate }) {
  const { rows } = await pool.query(
    `SELECT
       oi.item_name_snapshot AS item_name,
       COALESCE(SUM(oi.quantity), 0)::int AS total_quantity,
       COALESCE(SUM(oi.line_total), 0)::numeric AS total_sales,
       COUNT(DISTINCT oi.order_id)::int AS order_count
     FROM order_items oi
     INNER JOIN orders o ON o.id = oi.order_id
     WHERE o.order_date BETWEEN $1::date AND $2::date
       AND o.status IN ('preparing', 'ready', 'delivering', 'completed')
     GROUP BY oi.item_name_snapshot
     ORDER BY total_quantity DESC, total_sales DESC, oi.item_name_snapshot ASC`,
    [startDate, endDate]
  );

  return rows;
}

module.exports = {
  getOrderSummaryByDateRange,
  getDailyOrderSeriesByDateRange,
  getDailyItemQuantitiesByDateRange,
  getTopMenuSalesByDateRange,
};
