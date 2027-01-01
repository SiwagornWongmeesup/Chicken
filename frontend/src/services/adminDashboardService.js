import { apiRequest } from "./apiClient";

export async function fetchAdminSalesDashboard({
  preset = "today",
  startDate,
  endDate,
} = {}) {
  const params = new URLSearchParams();
  if (preset) params.set("preset", preset);
  if (preset === "custom" && startDate && endDate) {
    params.set("startDate", startDate);
    params.set("endDate", endDate);
  }

  const query = params.toString();
  const path = query
    ? `/api/admin352/dashboard/sales?${query}`
    : "/api/admin352/dashboard/sales";

  const data = await apiRequest(path, {
    method: "GET",
    credentials: "include",
  });

  return {
    range: data.range || {
      preset,
      startDate: startDate || "",
      endDate: endDate || "",
      daysCount: 1,
    },
    summary: data.summary || {
      totalOrders: 0,
      confirmedOrders: 0,
      completedOrders: 0,
      pendingOrders: 0,
      cancelledOrders: 0,
      totalRevenue: 0,
      subtotalRevenue: 0,
      deliveryFeeRevenue: 0,
      pendingRevenue: 0,
      averageOrderValue: 0,
      totalItemsSold: 0,
      reviewCount: 0,
      avgRating: 0,
    },
    dailySeries: Array.isArray(data.dailySeries) ? data.dailySeries : [],
    menuBreakdown: Array.isArray(data.menuBreakdown) ? data.menuBreakdown : [],
  };
}
