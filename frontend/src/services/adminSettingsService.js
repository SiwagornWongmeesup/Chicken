import { apiRequest } from "./apiClient";

export async function fetchAdminSettings() {
  const data = await apiRequest("/api/admin352/settings", {
    method: "GET",
    credentials: "include",
  });

  return {
    shop: data.shop || null,
    activeQueueCount: Number(data.activeQueueCount) || 0,
    orderDate: data.orderDate || "",
  };
}

export async function updateAdminSettings(payload) {
  const data = await apiRequest("/api/admin352/settings", {
    method: "PATCH",
    credentials: "include",
    body: JSON.stringify(payload),
  });

  return data.shop;
}

export async function toggleAdminShopOpenStatus(isOpen) {
  const data = await apiRequest("/api/admin352/settings/open-status", {
    method: "PATCH",
    credentials: "include",
    body: JSON.stringify({ isOpen: Boolean(isOpen) }),
  });

  return data.shop;
}
