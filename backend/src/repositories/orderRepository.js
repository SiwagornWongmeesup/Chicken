const { pool } = require("../db");

async function findMenuItemsByIds(menuItemIds) {
  if (!menuItemIds.length) return [];

  const { rows } = await pool.query(
    `SELECT
       id,
       category_id,
       name,
       price,
       is_available
     FROM menu_items
     WHERE id = ANY($1::bigint[])`,
    [menuItemIds]
  );
  return rows;
}

async function createOrderWithItems({
  orderDate,
  trackingToken,
  customerName,
  customerPhone,
  deliveryAddress,
  customerNote,
  subtotalAmount,
  deliveryFee,
  totalAmount,
  slipImageUrl,
  items,
}) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Serialize daily queue allocation per Thailand date to prevent duplicate queue_number races
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
      `luckyahome_queue:${orderDate}`,
    ]);

    const queueResult = await client.query(
      `SELECT COALESCE(MAX(queue_number), 0)::int AS max_queue
       FROM orders
       WHERE order_date = $1`,
      [orderDate]
    );
    const nextQueueNumber = queueResult.rows[0].max_queue + 1;

    const orderResult = await client.query(
      `INSERT INTO orders (
         order_date,
         queue_number,
         tracking_token,
         customer_name,
         customer_phone,
         delivery_address,
         customer_note,
         subtotal_amount,
         delivery_fee,
         total_amount,
         slip_image_url,
         status
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'pending')
       RETURNING *`,
      [
        orderDate,
        nextQueueNumber,
        trackingToken,
        customerName,
        customerPhone,
        deliveryAddress,
        customerNote || null,
        subtotalAmount,
        deliveryFee,
        totalAmount,
        slipImageUrl,
      ]
    );
    const createdOrder = orderResult.rows[0];

    const insertedItems = [];
    for (const item of items) {
      const itemResult = await client.query(
        `INSERT INTO order_items (
           order_id,
           menu_item_id,
           item_name_snapshot,
           unit_price_snapshot,
           options_snapshot,
           item_note,
           quantity,
           line_total
         )
         VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8)
         RETURNING *`,
        [
          createdOrder.id,
          item.menuItemId,
          item.itemNameSnapshot,
          item.unitPriceSnapshot,
          JSON.stringify(item.addonsSnapshot),
          item.itemNote || null,
          item.quantity,
          item.lineTotal,
        ]
      );
      insertedItems.push(itemResult.rows[0]);
    }

    await client.query("COMMIT");
    return { orderRow: createdOrder, itemRows: insertedItems };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function findOrderByTrackingToken(trackingToken) {
  const orderResult = await pool.query(
    `SELECT *
     FROM orders
     WHERE tracking_token = $1
     LIMIT 1`,
    [trackingToken]
  );

  const orderRow = orderResult.rows[0];
  if (!orderRow) return null;

  const itemsResult = await pool.query(
    `SELECT *
     FROM order_items
     WHERE order_id = $1
     ORDER BY id ASC`,
    [orderRow.id]
  );

  return {
    orderRow,
    itemRows: itemsResult.rows,
  };
}

async function countQueuesAhead(orderDate, queueNumber) {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS queues_ahead
     FROM orders
     WHERE order_date = $1
       AND queue_number < $2
       AND status IN ('pending', 'preparing')`,
    [orderDate, queueNumber]
  );
  return rows[0]?.queues_ahead || 0;
}

async function saveOrderReview(orderId, { rating, comment }) {
  const { rows } = await pool.query(
    `UPDATE orders
     SET
       review_rating = $2,
       review_comment = $3,
       reviewed_at = NOW(),
       updated_at = NOW()
     WHERE id = $1
     RETURNING *`,
    [orderId, rating, comment || null]
  );
  return rows[0] || null;
}

module.exports = {
  findMenuItemsByIds,
  createOrderWithItems,
  findOrderByTrackingToken,
  countQueuesAhead,
  saveOrderReview,
};
