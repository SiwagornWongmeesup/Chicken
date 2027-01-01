const { pool } = require("../db");

const ALLOWED_TIMESTAMP_COLUMNS = Object.freeze({
  preparing: "preparing_at",
  ready: "ready_at",
  delivering: "delivering_at",
  completed: "completed_at",
  cancelled: "cancelled_at",
});

async function findOrders({ orderDate, status, search }) {
  const conditions = ["order_date = $1"];
  const params = [orderDate];

  if (status && status !== "all") {
    params.push(status);
    conditions.push(`status = $${params.length}`);
  }

  if (search) {
    params.push(`%${search}%`);
    const idx = params.length;
    conditions.push(
      `(
        customer_name ILIKE $${idx}
        OR customer_phone ILIKE $${idx}
        OR delivery_address ILIKE $${idx}
        OR LPAD(queue_number::text, 3, '0') ILIKE $${idx}
        OR queue_number::text ILIKE $${idx}
      )`
    );
  }

  const { rows } = await pool.query(
    `SELECT *
     FROM orders
     WHERE ${conditions.join(" AND ")}
     ORDER BY
       CASE status
         WHEN 'pending' THEN 1
         WHEN 'preparing' THEN 2
         WHEN 'ready' THEN 3
         WHEN 'delivering' THEN 4
         WHEN 'completed' THEN 5
         WHEN 'cancelled' THEN 6
         ELSE 7
       END ASC,
       CASE
         WHEN status IN ('completed', 'cancelled') THEN -queue_number
         ELSE queue_number
       END ASC,
       id ASC`,
    params
  );

  return rows;
}

async function findOrderItemsByOrderIds(orderIds) {
  if (!orderIds.length) return [];

  const { rows } = await pool.query(
    `SELECT
       oi.*,
       m.image_url AS menu_image_url
     FROM order_items oi
     LEFT JOIN menu_items m ON m.id = oi.menu_item_id
     WHERE oi.order_id = ANY($1::bigint[])
     ORDER BY oi.order_id ASC, oi.id ASC`,
    [orderIds]
  );

  return rows;
}

async function countOrdersByStatus(orderDate) {
  const { rows } = await pool.query(
    `SELECT
       status,
       COUNT(*)::int AS count
     FROM orders
     WHERE order_date = $1
     GROUP BY status`,
    [orderDate]
  );

  return rows;
}

async function countActiveOrdersForDate(orderDate) {
  const { rows } = await pool.query(
    `SELECT
       COUNT(*) FILTER (WHERE status = 'pending')::int AS pending_count,
       COUNT(*) FILTER (WHERE status = 'preparing')::int AS preparing_count,
       COUNT(*) FILTER (WHERE status IN ('pending', 'preparing'))::int AS active_count
     FROM orders
     WHERE order_date = $1`,
    [orderDate]
  );

  return (
    rows[0] || {
      pending_count: 0,
      preparing_count: 0,
      active_count: 0,
    }
  );
}

async function findOrderById(orderId) {
  const { rows } = await pool.query(
    `SELECT *
     FROM orders
     WHERE id = $1
     LIMIT 1`,
    [orderId]
  );

  return rows[0] || null;
}

async function updateOrderStatusAtomic({
  orderId,
  expectedCurrentStatus,
  nextStatus,
  cancelReason,
}) {
  const timestampColumn = ALLOWED_TIMESTAMP_COLUMNS[nextStatus];
  if (!timestampColumn) {
    throw new Error(`Unsupported status timestamp column for status: ${nextStatus}`);
  }

  const isCancelling = nextStatus === "cancelled";

  const { rows } = await pool.query(
    `UPDATE orders
     SET
       status = $3,
       ${timestampColumn} = NOW(),
       cancel_reason = CASE WHEN $4::boolean THEN $5 ELSE cancel_reason END,
       updated_at = NOW()
     WHERE id = $1
       AND status = $2
     RETURNING *`,
    [orderId, expectedCurrentStatus, nextStatus, isCancelling, cancelReason || null]
  );

  return rows[0] || null;
}

module.exports = {
  findOrders,
  findOrderItemsByOrderIds,
  countOrdersByStatus,
  countActiveOrdersForDate,
  findOrderById,
  updateOrderStatusAtomic,
};
