import { apiRequest, resolveAssetUrl } from "./apiClient";

const MY_TOKENS_STORAGE_KEY = "luckyahome_my_order_tokens_v1";
const LATEST_TOKEN_STORAGE_KEY = "luckyahome_latest_order_token_v3";
const PROFILE_STORAGE_KEY = "luckyahome_mock_profile_v1";
const MAX_STORED_MY_ORDERS = 10;

const FINAL_ORDER_STATUSES = new Set(["completed", "cancelled"]);
const orderCacheByToken = new Map();
let myOrdersCache = null;
let myOrdersInFlight = null;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizeOrder(order) {
  if (!order) return null;
  return {
    ...order,
    slipImageUrl: resolveAssetUrl(order.slipImageUrl),
    items: Array.isArray(order.items) ? order.items : [],
  };
}

function cacheOrder(order) {
  if (!order?.trackingToken) return;
  orderCacheByToken.set(order.trackingToken, {
    order,
    updatedAt: Date.now(),
  });

  if (Array.isArray(myOrdersCache)) {
    const idx = myOrdersCache.findIndex(
      (entry) => entry.trackingToken === order.trackingToken
    );
    if (idx >= 0) {
      const next = [...myOrdersCache];
      next[idx] = order;
      myOrdersCache = next;
    } else {
      myOrdersCache = [order, ...myOrdersCache].slice(0, MAX_STORED_MY_ORDERS);
    }
  }
}

export function isOrderFinalStatus(order) {
  return Boolean(order && FINAL_ORDER_STATUSES.has(order.status));
}

export function getCachedOrderByToken(token) {
  if (!token || typeof token !== "string") return null;
  return orderCacheByToken.get(token)?.order || null;
}

export function getCachedMyOrders() {
  return Array.isArray(myOrdersCache) ? myOrdersCache : null;
}

function readMyOrderTokens() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(MY_TOKENS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, MAX_STORED_MY_ORDERS) : [];
  } catch {
    return [];
  }
}

function writeMyOrderTokens(tokens) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      MY_TOKENS_STORAGE_KEY,
      JSON.stringify(tokens.slice(0, MAX_STORED_MY_ORDERS))
    );
  } catch {
    // Ignore storage errors
  }
}

function recordMyOrderToken(token) {
  if (typeof window === "undefined" || !token) return;
  try {
    const current = readMyOrderTokens();
    const next = [token, ...current.filter((t) => t !== token)].slice(
      0,
      MAX_STORED_MY_ORDERS
    );
    writeMyOrderTokens(next);
    window.localStorage.setItem(LATEST_TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage errors
  }
}

function removeStaleOrderTokens(staleTokens) {
  if (typeof window === "undefined" || staleTokens.size === 0) return;
  try {
    const remaining = readMyOrderTokens().filter((t) => !staleTokens.has(t));
    writeMyOrderTokens(remaining);

    const latest = window.localStorage.getItem(LATEST_TOKEN_STORAGE_KEY);
    if (latest && staleTokens.has(latest)) {
      if (remaining.length > 0) {
        window.localStorage.setItem(LATEST_TOKEN_STORAGE_KEY, remaining[0]);
      } else {
        window.localStorage.removeItem(LATEST_TOKEN_STORAGE_KEY);
      }
    }
  } catch {
    // Ignore storage errors
  }
}

export function formatQueueCode(queueNumber) {
  return String(queueNumber).padStart(3, "0");
}

export function getLatestOrderToken() {
  if (typeof window === "undefined") return null;
  try {
    const token = window.localStorage.getItem(LATEST_TOKEN_STORAGE_KEY);
    return token && UUID_REGEX.test(token) ? token : null;
  } catch {
    return null;
  }
}

export function getSavedCustomerProfile() {
  if (typeof window === "undefined") {
    return { customerName: "", customerPhone: "", deliveryAddress: "" };
  }
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return { customerName: "", customerPhone: "", deliveryAddress: "" };
    return JSON.parse(raw);
  } catch {
    return { customerName: "", customerPhone: "", deliveryAddress: "" };
  }
}

export function saveCustomerProfile(profile) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      PROFILE_STORAGE_KEY,
      JSON.stringify({
        customerName: (profile.customerName || "").trim(),
        customerPhone: (profile.customerPhone || "").trim(),
        deliveryAddress: (profile.deliveryAddress || "").trim(),
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Validates Thai phone numbers (9-10 digits starting with 0 after stripping spaces/hyphens).
 */
export function isValidThaiPhone(phone) {
  const digits = String(phone || "").replace(/[\s-]/g, "");
  return /^0\d{8,9}$/.test(digits);
}

/**
 * Fetches a single order by tracking token from GET /api/orders/:token.
 * Returns null if the token is invalid or does not exist (404).
 */
export async function getOrderByToken(token) {
  if (!token || typeof token !== "string" || !UUID_REGEX.test(token)) {
    return null;
  }

  try {
    const data = await apiRequest(`/api/orders/${encodeURIComponent(token)}`);
    const normalized = normalizeOrder(data.order);
    cacheOrder(normalized);
    return normalized;
  } catch (err) {
    if (err?.status === 404) {
      return null;
    }
    throw err;
  }
}

/**
 * Privacy-safe batch lookup: fetches up to 10 orders saved on THIS device
 * in a SINGLE POST /api/orders/lookup request (instead of N individual GETs).
 */
export async function getMyOrders() {
  const storedTokens = readMyOrderTokens();
  if (storedTokens.length === 0) {
    myOrdersCache = [];
    return [];
  }

  const staleTokens = new Set();
  const validTokens = [];

  for (const token of storedTokens) {
    if (typeof token === "string" && UUID_REGEX.test(token)) {
      if (!validTokens.includes(token)) {
        validTokens.push(token);
      }
    } else {
      staleTokens.add(token);
    }
  }

  if (validTokens.length === 0) {
    if (staleTokens.size > 0) removeStaleOrderTokens(staleTokens);
    myOrdersCache = [];
    return [];
  }

  if (myOrdersInFlight) {
    return myOrdersInFlight;
  }

  myOrdersInFlight = (async () => {
    try {
      const data = await apiRequest("/api/orders/lookup", {
        method: "POST",
        body: JSON.stringify({ tokens: validTokens }),
      });

      const orders = (Array.isArray(data.orders) ? data.orders : [])
        .map(normalizeOrder)
        .filter(Boolean);

      const returnedTokenSet = new Set(
        orders.map((order) => order.trackingToken)
      );
      for (const token of validTokens) {
        if (!returnedTokenSet.has(token)) {
          staleTokens.add(token);
        }
      }

      if (staleTokens.size > 0) {
        removeStaleOrderTokens(staleTokens);
      }

      const sorted = orders.sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
      );

      for (const order of sorted) {
        orderCacheByToken.set(order.trackingToken, {
          order,
          updatedAt: Date.now(),
        });
      }
      myOrdersCache = sorted;

      return sorted;
    } finally {
      myOrdersInFlight = null;
    }
  })();

  return myOrdersInFlight;
}

/**
 * Submits an order to POST /api/orders.
 * Backend validates catalog prices, delivery zone fee, and slip upload authoritatively.
 */
export async function createOrder(payload) {
  const customerName = (payload.customerName || "").trim();
  const customerPhone = (payload.customerPhone || "").trim();
  const deliveryAddress = (payload.deliveryAddress || "").trim();
  const deliveryZone = payload.deliveryZone || "nearby";
  const customerNote = (payload.customerNote || "").trim();
  const slipImageUrl = payload.slipImageUrl || "";

  if (!customerName || !customerPhone || !deliveryAddress) {
    throw new Error("กรุณากรอกชื่อเล่น เบอร์โทร และที่อยู่จัดส่งให้ครบถ้วน");
  }
  if (!isValidThaiPhone(customerPhone)) {
    throw new Error("กรุณากรอกเบอร์โทรศัพท์ที่ถูกต้อง (9–10 หลัก ขึ้นต้นด้วย 0)");
  }
  if (!slipImageUrl) {
    throw new Error("กรุณาแนบสลิปโอนเงินก่อนกดยืนยันการสั่งซื้อ");
  }
  if (!Array.isArray(payload.items) || payload.items.length === 0) {
    throw new Error("ไม่มีรายการอาหารในตะกร้า");
  }

  const data = await apiRequest("/api/orders", {
    method: "POST",
    body: JSON.stringify({
      customerName,
      customerPhone,
      deliveryAddress,
      deliveryZone,
      customerNote,
      slipImageUrl,
      items: payload.items,
    }),
  });

  const createdOrder = normalizeOrder(data.order);
  saveCustomerProfile({ customerName, customerPhone, deliveryAddress });
  recordMyOrderToken(createdOrder.trackingToken);
  cacheOrder(createdOrder);

  return createdOrder;
}

/**
 * Submits a customer review to POST /api/orders/:token/review.
 */
export async function submitOrderReview(token, { rating, comment }) {
  const numericRating = Number(rating);
  if (!numericRating || numericRating < 1 || numericRating > 5) {
    throw new Error("กรุณาให้คะแนน 1 ถึง 5 ดาว");
  }

  const data = await apiRequest(`/api/orders/${encodeURIComponent(token)}/review`, {
    method: "POST",
    body: JSON.stringify({
      rating: numericRating,
      comment: (comment || "").trim(),
    }),
  });

  const reviewedOrder = normalizeOrder(data.order);
  cacheOrder(reviewedOrder);
  return reviewedOrder;
}
