import { apiRequest, resolveAssetUrl } from "./apiClient";
import { compressImageFileToDataUrl } from "./imageCompressService";

const PREFETCH_FRESH_MS = 10_000;

let cachedCatalogEntry = null;
let inflightCatalogPromise = null;
let cacheGeneration = 0;

function normalizeMenuItem(item) {
  if (!item) return null;
  return {
    ...item,
    imageUrl: resolveAssetUrl(item.imageUrl),
    optionGroups: Array.isArray(item.optionGroups) ? item.optionGroups : [],
  };
}

function normalizeCatalog(data) {
  const categories = Array.isArray(data?.categories) ? data.categories : [];
  const menuItems = Array.isArray(data?.menuItems)
    ? data.menuItems.map(normalizeMenuItem)
    : [];

  return {
    summary: data?.summary || {
      totalCategories: categories.length,
      activeCategories: categories.filter((c) => c.isActive).length,
      totalItems: menuItems.length,
      availableItems: menuItems.filter((i) => i.isAvailable).length,
      unavailableItems: menuItems.filter((i) => !i.isAvailable).length,
    },
    categories,
    menuItems,
  };
}

export function getCachedAdminMenuCatalog() {
  return cachedCatalogEntry;
}

export function isAdminMenuCacheFresh(
  cacheEntry,
  maxAgeMs = PREFETCH_FRESH_MS
) {
  if (!cacheEntry || typeof cacheEntry.updatedAt !== "number") return false;
  return Date.now() - cacheEntry.updatedAt < maxAgeMs;
}

export function updateAdminMenuCacheData(nextCatalog) {
  cachedCatalogEntry = {
    data: nextCatalog,
    updatedAt: Date.now(),
  };
}

export function clearAdminMenuCache() {
  cacheGeneration += 1;
  cachedCatalogEntry = null;
  inflightCatalogPromise = null;
}

export async function fetchAdminMenuCatalog() {
  if (inflightCatalogPromise) {
    return inflightCatalogPromise;
  }

  const requestGeneration = cacheGeneration;

  const requestPromise = (async () => {
    const data = await apiRequest("/api/admin352/menu", {
      method: "GET",
      credentials: "include",
    });

    const normalized = normalizeCatalog(data);

    if (requestGeneration === cacheGeneration) {
      cachedCatalogEntry = {
        data: normalized,
        updatedAt: Date.now(),
      };
    }

    return normalized;
  })();

  inflightCatalogPromise = requestPromise;

  try {
    return await requestPromise;
  } finally {
    if (inflightCatalogPromise === requestPromise) {
      inflightCatalogPromise = null;
    }
  }
}

export function prefetchAdminMenuCatalog() {
  if (isAdminMenuCacheFresh(cachedCatalogEntry, PREFETCH_FRESH_MS)) {
    return Promise.resolve(cachedCatalogEntry.data);
  }
  return fetchAdminMenuCatalog().catch(() => null);
}

export function readMenuImageAsDataUrl(file) {
  return compressImageFileToDataUrl(file, {
    maxWidth: 1200,
    maxHeight: 1200,
    quality: 0.82,
    label: "เมนู",
  });
}

// --- Categories ---

export async function createAdminCategory({ name, sortOrder, isActive = true }) {
  const data = await apiRequest("/api/admin352/menu/categories", {
    method: "POST",
    credentials: "include",
    body: JSON.stringify({ name, sortOrder, isActive }),
  });
  return data.category;
}

export async function updateAdminCategory(categoryId, payload) {
  const data = await apiRequest(
    `/api/admin352/menu/categories/${encodeURIComponent(categoryId)}`,
    {
      method: "PATCH",
      credentials: "include",
      body: JSON.stringify(payload),
    }
  );
  return data.category;
}

export async function deleteAdminCategory(categoryId) {
  return apiRequest(
    `/api/admin352/menu/categories/${encodeURIComponent(categoryId)}`,
    {
      method: "DELETE",
      credentials: "include",
    }
  );
}

// --- Menu Items ---

export async function createAdminMenuItem(payload) {
  const data = await apiRequest("/api/admin352/menu/items", {
    method: "POST",
    credentials: "include",
    body: JSON.stringify(payload),
  });
  return normalizeMenuItem(data.item);
}

export async function updateAdminMenuItem(itemId, payload) {
  const data = await apiRequest(
    `/api/admin352/menu/items/${encodeURIComponent(itemId)}`,
    {
      method: "PATCH",
      credentials: "include",
      body: JSON.stringify(payload),
    }
  );
  return normalizeMenuItem(data.item);
}

export async function toggleAdminMenuItemAvailability(itemId, isAvailable) {
  const data = await apiRequest(
    `/api/admin352/menu/items/${encodeURIComponent(itemId)}/availability`,
    {
      method: "PATCH",
      credentials: "include",
      body: JSON.stringify({ isAvailable }),
    }
  );
  return normalizeMenuItem(data.item);
}

export async function deleteAdminMenuItem(itemId) {
  return apiRequest(
    `/api/admin352/menu/items/${encodeURIComponent(itemId)}`,
    {
      method: "DELETE",
      credentials: "include",
    }
  );
}

// --- Option Groups (Add-on Groups) ---

export async function createAdminOptionGroup(menuItemId, payload) {
  const data = await apiRequest(
    `/api/admin352/menu/items/${encodeURIComponent(menuItemId)}/option-groups`,
    {
      method: "POST",
      credentials: "include",
      body: JSON.stringify(payload),
    }
  );
  return data.optionGroup;
}

export async function updateAdminOptionGroup(groupId, payload) {
  const data = await apiRequest(
    `/api/admin352/menu/option-groups/${encodeURIComponent(groupId)}`,
    {
      method: "PATCH",
      credentials: "include",
      body: JSON.stringify(payload),
    }
  );
  return data.optionGroup;
}

export async function deleteAdminOptionGroup(groupId) {
  return apiRequest(
    `/api/admin352/menu/option-groups/${encodeURIComponent(groupId)}`,
    {
      method: "DELETE",
      credentials: "include",
    }
  );
}

export async function cloneAdminOptionGroups(menuItemId, sourceGroupIds) {
  const data = await apiRequest(
    `/api/admin352/menu/items/${encodeURIComponent(menuItemId)}/option-groups/clone`,
    {
      method: "POST",
      credentials: "include",
      body: JSON.stringify({ sourceGroupIds }),
    }
  );
  return Array.isArray(data.optionGroups) ? data.optionGroups : [];
}

// --- Options (Add-on Choices) ---

export async function createAdminOption(groupId, payload) {
  const data = await apiRequest(
    `/api/admin352/menu/option-groups/${encodeURIComponent(groupId)}/options`,
    {
      method: "POST",
      credentials: "include",
      body: JSON.stringify(payload),
    }
  );
  return data.option;
}

export async function updateAdminOption(optionId, payload) {
  const data = await apiRequest(
    `/api/admin352/menu/options/${encodeURIComponent(optionId)}`,
    {
      method: "PATCH",
      credentials: "include",
      body: JSON.stringify(payload),
    }
  );
  return data.option;
}

export async function toggleAdminOptionAvailability(optionId, isAvailable) {
  const data = await apiRequest(
    `/api/admin352/menu/options/${encodeURIComponent(optionId)}/availability`,
    {
      method: "PATCH",
      credentials: "include",
      body: JSON.stringify({ isAvailable }),
    }
  );
  return data.option;
}

export async function deleteAdminOption(optionId) {
  return apiRequest(
    `/api/admin352/menu/options/${encodeURIComponent(optionId)}`,
    {
      method: "DELETE",
      credentials: "include",
    }
  );
}
