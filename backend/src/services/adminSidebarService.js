const adminOrderRepository = require("../repositories/adminOrderRepository");
const adminReviewRepository = require("../repositories/adminReviewRepository");
const shopService = require("./shopService");

function parseOptionalIsoDate(rawValue) {
  if (!rawValue || typeof rawValue !== "string") return null;
  const trimmed = rawValue.trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed.toISOString();
}

async function getSidebarBadges({ reviewsSince } = {}) {
  const todayDate = shopService.getTodayDateTH();
  const normalizedReviewsSince = parseOptionalIsoDate(reviewsSince);

  const [orderCounts, reviewCounts] = await Promise.all([
    adminOrderRepository.countActiveOrdersForDate(todayDate),
    adminReviewRepository.getReviewBadgeCounts(normalizedReviewsSince),
  ]);

  return {
    date: todayDate,
    activeOrdersCount: Number(orderCounts.active_count) || 0,
    pendingOrdersCount: Number(orderCounts.pending_count) || 0,
    preparingOrdersCount: Number(orderCounts.preparing_count) || 0,
    unreadReviewsCount: Number(reviewCounts.unread_reviews) || 0,
    totalReviews: Number(reviewCounts.total_reviews) || 0,
    latestReviewedAt: reviewCounts.latest_reviewed_at
      ? new Date(reviewCounts.latest_reviewed_at).toISOString()
      : null,
    serverNow: reviewCounts.server_now
      ? new Date(reviewCounts.server_now).toISOString()
      : new Date().toISOString(),
  };
}

module.exports = {
  getSidebarBadges,
};
