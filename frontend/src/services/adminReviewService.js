import { apiRequest } from "./apiClient";

export async function fetchAdminReviews({
  rating = "all",
  hasComment = false,
  search = "",
  page = 1,
  limit = 20,
} = {}) {
  const params = new URLSearchParams();
  if (rating && rating !== "all") params.set("rating", String(rating));
  if (hasComment) params.set("hasComment", "true");
  if (search && search.trim()) params.set("search", search.trim());
  params.set("page", String(page));
  params.set("limit", String(limit));

  const data = await apiRequest(`/api/admin352/reviews?${params.toString()}`, {
    method: "GET",
    credentials: "include",
  });

  return {
    summary: data.summary || {
      totalReviews: 0,
      avgRating: 0,
      withCommentCount: 0,
      positiveCount: 0,
      positivePercent: 0,
      breakdown: [5, 4, 3, 2, 1].map((star) => ({
        rating: star,
        count: 0,
        percent: 0,
      })),
    },
    pagination: data.pagination || {
      total: 0,
      page: 1,
      limit,
      totalPages: 1,
    },
    reviews: Array.isArray(data.reviews) ? data.reviews : [],
  };
}
