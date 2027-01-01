import { apiRequest, resolveAssetUrl } from "./apiClient";

export async function fetchAdminFinanceOverview({
  preset = "this_month",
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
    ? `/api/admin352/finance/overview?${query}`
    : "/api/admin352/finance/overview";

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
    categories: data.categories || {
      income: ["หน้าร้าน", "เดลิเวอรี่", "ออนไลน์", "อื่นๆ"],
      expense: ["วัตถุดิบ", "แพ็กเกจจิ้ง", "ค่าแก๊ส", "ค่าส่ง", "อื่นๆ"],
    },
    summary: data.summary || {
      onlineRevenue: 0,
      onlineOrderCount: 0,
      manualIncome: 0,
      totalIncome: 0,
      totalExpense: 0,
      netProfit: 0,
      profitMarginPercent: 0,
      ingredientExpense: 0,
      totalMenuItemsSold: 0,
      estimatedMenuCostTotal: 0,
      estimatedMenuProfitTotal: 0,
    },
    dailyChart: Array.isArray(data.dailyChart) ? data.dailyChart : [],
    transactions: Array.isArray(data.transactions) ? data.transactions : [],
    menuCosts: Array.isArray(data.menuCosts)
      ? data.menuCosts.map((menu) => ({
          ...menu,
          imageUrl: resolveAssetUrl(menu.imageUrl),
        }))
      : [],
  };
}

export async function createAdminFinanceTransaction(payload) {
  const data = await apiRequest("/api/admin352/finance/transactions", {
    method: "POST",
    credentials: "include",
    body: JSON.stringify(payload),
  });
  return data.transaction;
}

export async function deleteAdminFinanceTransaction(transactionId) {
  return apiRequest(
    `/api/admin352/finance/transactions/${encodeURIComponent(transactionId)}`,
    {
      method: "DELETE",
      credentials: "include",
    }
  );
}

export async function updateAdminMenuCostPrice({ menuItemId, costPrice }) {
  const data = await apiRequest(
    `/api/admin352/finance/menu-costs/${encodeURIComponent(menuItemId)}`,
    {
      method: "PATCH",
      credentials: "include",
      body: JSON.stringify({ costPrice: Number(costPrice) }),
    }
  );
  return data.menu;
}
