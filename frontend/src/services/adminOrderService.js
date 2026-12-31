import { apiRequest, resolveAssetUrl } from "./apiClient";

const PREFETCH_FRESH_MS = 10_000;
const MAX_CACHED_DATES = 14;

const ordersCacheByDate = new Map();
const inflightRequestsByDate = new Map();
let cacheGeneration = 0;

function isCacheableFullDayQuery({ status, search }) {
  return (!status || status === "all") && (!search || !search.trim());
}

function writeOrdersCache(orderDate, data) {
  if (!orderDate) return;
  ordersCacheByDate.delete(orderDate);
  ordersCacheByDate.set(orderDate, {
    data,
    updatedAt: Date.now(),
  });

  if (ordersCacheByDate.size > MAX_CACHED_DATES) {
    const oldestKey = ordersCacheByDate.keys().next().value;
    if (oldestKey !== undefined) {
      ordersCacheByDate.delete(oldestKey);
    }
  }
}

function normalizeAdminOrder(order) {
  if (!order) return null;
  return {
    ...order,
    slipImageUrl: resolveAssetUrl(order.slipImageUrl),
    items: Array.isArray(order.items)
      ? order.items.map((item) => ({
          ...item,
          menuImageUrl: resolveAssetUrl(item.menuImageUrl),
        }))
      : [],
  };
}

export function getTodayDateTH() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

export function getCachedAdminOrders(date) {
  const key = date || getTodayDateTH();
  return ordersCacheByDate.get(key) || null;
}

export function isAdminOrdersCacheFresh(cacheEntry, maxAgeMs = PREFETCH_FRESH_MS) {
  if (!cacheEntry || typeof cacheEntry.updatedAt !== "number") return false;
  return Date.now() - cacheEntry.updatedAt < maxAgeMs;
}

export function clearAdminOrdersCache() {
  cacheGeneration += 1;
  ordersCacheByDate.clear();
  inflightRequestsByDate.clear();
}

export async function fetchAdminOrders({ date, status = "all", search = "" } = {}) {
  const cacheable = isCacheableFullDayQuery({ status, search });
  const cacheKey = cacheable ? date || getTodayDateTH() : null;

  if (cacheKey && inflightRequestsByDate.has(cacheKey)) {
    return inflightRequestsByDate.get(cacheKey);
  }

  const params = new URLSearchParams();
  if (date) params.set("date", date);
  if (status && status !== "all") params.set("status", status);
  if (search && search.trim()) params.set("search", search.trim());

  const query = params.toString();
  const path = query ? `/api/admin352/orders?${query}` : "/api/admin352/orders";
  const requestGeneration = cacheGeneration;

  const requestPromise = (async () => {
    const data = await apiRequest(path, {
      method: "GET",
      credentials: "include",
    });

    const normalized = {
      orderDate: data.orderDate || date || getTodayDateTH(),
      counts: data.counts || {
        all: 0,
        pending: 0,
        preparing: 0,
        ready: 0,
        delivering: 0,
        completed: 0,
        cancelled: 0,
      },
      activeQueueCount: Number(data.activeQueueCount) || 0,
      orders: Array.isArray(data.orders) ? data.orders.map(normalizeAdminOrder) : [],
    };

    if (cacheable && requestGeneration === cacheGeneration) {
      writeOrdersCache(normalized.orderDate, normalized);
      if (cacheKey && cacheKey !== normalized.orderDate) {
        writeOrdersCache(cacheKey, normalized);
      }
    }

    return normalized;
  })();

  if (cacheKey) {
    inflightRequestsByDate.set(cacheKey, requestPromise);
  }

  try {
    return await requestPromise;
  } finally {
    if (cacheKey && inflightRequestsByDate.get(cacheKey) === requestPromise) {
      inflightRequestsByDate.delete(cacheKey);
    }
  }
}

export function prefetchAdminOrders(date) {
  const targetDate = date || getTodayDateTH();
  const cached = ordersCacheByDate.get(targetDate);

  if (isAdminOrdersCacheFresh(cached, PREFETCH_FRESH_MS)) {
    return Promise.resolve(cached.data);
  }

  return fetchAdminOrders({ date: targetDate, status: "all" }).catch(() => null);
}

export async function updateAdminOrderStatus({
  orderId,
  status,
  cancelReason = "",
}) {
  const data = await apiRequest(
    `/api/admin352/orders/${encodeURIComponent(orderId)}/status`,
    {
      method: "PATCH",
      credentials: "include",
      body: JSON.stringify({
        status,
        cancelReason,
      }),
    }
  );

  return normalizeAdminOrder(data.order);
}
