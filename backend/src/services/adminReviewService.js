const adminReviewRepository = require("../repositories/adminReviewRepository");

async function listReviews({
  rating = "all",
  hasComment = false,
  search = "",
  page = 1,
  limit = 20,
} = {}) {
  const normalizedFilters = {
    rating,
    hasComment: Boolean(hasComment),
    search: String(search || "").trim(),
  };

  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
  const safePage = Math.max(1, Number(page) || 1);
  const offset = (safePage - 1) * safeLimit;

  const [statsRow, totalFiltered, reviewRows] = await Promise.all([
    adminReviewRepository.getReviewSummaryStats(),
    adminReviewRepository.countFilteredReviews(normalizedFilters),
    adminReviewRepository.findFilteredReviews(normalizedFilters, {
      limit: safeLimit,
      offset,
    }),
  ]);

  const orderIds = reviewRows.map((row) => Number(row.id));
  const itemRows = await adminReviewRepository.findOrderItemsByOrderIds(orderIds);

  const itemsByOrderId = new Map();
  for (const item of itemRows) {
    const orderId = Number(item.order_id);
    if (!itemsByOrderId.has(orderId)) {
      itemsByOrderId.set(orderId, []);
    }
    itemsByOrderId.get(orderId).push({
      id: Number(item.id),
      itemName: item.item_name_snapshot,
      quantity: Number(item.quantity),
    });
  }

  const totalReviews = Number(statsRow?.total_reviews) || 0;
  const ratingCounts = {
    5: Number(statsRow?.rating_5) || 0,
    4: Number(statsRow?.rating_4) || 0,
    3: Number(statsRow?.rating_3) || 0,
    2: Number(statsRow?.rating_2) || 0,
    1: Number(statsRow?.rating_1) || 0,
  };

  const positiveCount = ratingCounts[5] + ratingCounts[4];
  const positivePercent =
    totalReviews > 0 ? Math.round((positiveCount / totalReviews) * 1000) / 10 : 0;

  const breakdown = [5, 4, 3, 2, 1].map((star) => ({
    rating: star,
    count: ratingCounts[star],
    percent:
      totalReviews > 0
        ? Math.round((ratingCounts[star] / totalReviews) * 1000) / 10
        : 0,
  }));

  const reviews = reviewRows.map((row) => {
    const id = Number(row.id);
    return {
      id,
      orderDate: row.order_date,
      queueNumber: Number(row.queue_number),
      trackingToken: row.tracking_token,
      customerName: row.customer_name,
      totalAmount: Number(row.total_amount),
      rating: Number(row.review_rating),
      comment: row.review_comment || "",
      reviewedAt: row.reviewed_at || row.created_at,
      items: itemsByOrderId.get(id) || [],
    };
  });

  const totalPages = Math.max(1, Math.ceil(totalFiltered / safeLimit));

  return {
    summary: {
      totalReviews,
      avgRating: Number(statsRow?.avg_rating) || 0,
      withCommentCount: Number(statsRow?.with_comment_count) || 0,
      positiveCount,
      positivePercent,
      breakdown,
    },
    pagination: {
      total: totalFiltered,
      page: safePage,
      limit: safeLimit,
      totalPages,
    },
    reviews,
  };
}

module.exports = {
  listReviews,
};
