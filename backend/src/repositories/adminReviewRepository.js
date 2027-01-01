const { pool } = require("../db");

async function getReviewSummaryStats() {
  const { rows } = await pool.query(
    `SELECT
       COUNT(*)::int AS total_reviews,
       COALESCE(ROUND(AVG(review_rating)::numeric, 2), 0)::numeric AS avg_rating,
       COUNT(*) FILTER (WHERE review_comment IS NOT NULL AND BTRIM(review_comment) <> '')::int AS with_comment_count,
       COUNT(*) FILTER (WHERE review_rating = 5)::int AS rating_5,
       COUNT(*) FILTER (WHERE review_rating = 4)::int AS rating_4,
       COUNT(*) FILTER (WHERE review_rating = 3)::int AS rating_3,
       COUNT(*) FILTER (WHERE review_rating = 2)::int AS rating_2,
       COUNT(*) FILTER (WHERE review_rating = 1)::int AS rating_1
     FROM orders
     WHERE review_rating IS NOT NULL`
  );

  return rows[0] || null;
}

function buildReviewWhereClause({ rating, hasComment, search }) {
  const conditions = ["review_rating IS NOT NULL"];
  const params = [];

  if (rating && rating !== "all") {
    params.push(Number(rating));
    conditions.push(`review_rating = $${params.length}`);
  }

  if (hasComment) {
    conditions.push(
      "(review_comment IS NOT NULL AND BTRIM(review_comment) <> '')"
    );
  }

  if (search) {
    params.push(`%${search}%`);
    const idx = params.length;
    conditions.push(
      `(
        customer_name ILIKE $${idx}
        OR COALESCE(review_comment, '') ILIKE $${idx}
        OR LPAD(queue_number::text, 3, '0') ILIKE $${idx}
        OR queue_number::text ILIKE $${idx}
      )`
    );
  }

  return {
    whereSql: conditions.join(" AND "),
    params,
  };
}

async function countFilteredReviews(filters) {
  const { whereSql, params } = buildReviewWhereClause(filters);
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM orders
     WHERE ${whereSql}`,
    params
  );

  return rows[0]?.total || 0;
}

async function findFilteredReviews(filters, { limit, offset }) {
  const { whereSql, params } = buildReviewWhereClause(filters);
  params.push(limit, offset);
  const limitIdx = params.length - 1;
  const offsetIdx = params.length;

  const { rows } = await pool.query(
    `SELECT
       id,
       TO_CHAR(order_date, 'YYYY-MM-DD') AS order_date,
       queue_number,
       tracking_token,
       customer_name,
       total_amount,
       review_rating,
       review_comment,
       reviewed_at,
       created_at
     FROM orders
     WHERE ${whereSql}
     ORDER BY reviewed_at DESC NULLS LAST, id DESC
     LIMIT $${limitIdx}
     OFFSET $${offsetIdx}`,
    params
  );

  return rows;
}

async function findOrderItemsByOrderIds(orderIds) {
  if (!orderIds.length) return [];

  const { rows } = await pool.query(
    `SELECT
       id,
       order_id,
       item_name_snapshot,
       quantity
     FROM order_items
     WHERE order_id = ANY($1::bigint[])
     ORDER BY order_id ASC, id ASC`,
    [orderIds]
  );

  return rows;
}

async function getReviewBadgeCounts(reviewsSinceIso = null) {
  const { rows } = await pool.query(
    `SELECT
       COUNT(*)::int AS total_reviews,
       COUNT(*) FILTER (
         WHERE $1::timestamptz IS NULL
            OR COALESCE(reviewed_at, created_at) > $1::timestamptz
       )::int AS unread_reviews,
       MAX(COALESCE(reviewed_at, created_at)) AS latest_reviewed_at,
       NOW() AS server_now
     FROM orders
     WHERE review_rating IS NOT NULL`,
    [reviewsSinceIso]
  );

  return (
    rows[0] || {
      total_reviews: 0,
      unread_reviews: 0,
      latest_reviewed_at: null,
      server_now: new Date().toISOString(),
    }
  );
}

module.exports = {
  getReviewSummaryStats,
  getReviewBadgeCounts,
  countFilteredReviews,
  findFilteredReviews,
  findOrderItemsByOrderIds,
};
