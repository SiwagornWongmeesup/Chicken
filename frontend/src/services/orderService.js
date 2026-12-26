import {
  calculateDeliveryFee,
  getDeliveryZoneById,
  getShopSettings,
  resolveOrderItemsFromCatalog,
} from "./shopService";

// Mock order service using localStorage so customer checkout, tracking & reviews work end-to-end.
// Later, swap these functions to call Express endpoints (/api/orders, /api/orders/:token, /api/queue).

const ORDERS_STORAGE_KEY = "luckyahome_mock_orders_v3";
const MY_TOKENS_STORAGE_KEY = "luckyahome_my_order_tokens_v1";
const LATEST_TOKEN_STORAGE_KEY = "luckyahome_latest_order_token_v3";
const PROFILE_STORAGE_KEY = "luckyahome_mock_profile_v1";

// Active kitchen queue statuses (matches PLAN.md: pending + preparing)
const ACTIVE_QUEUE_STATUSES = new Set(["pending", "preparing"]);

function getTodayDateTH() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function createInitialMockOrders(today) {
  const now = Date.now();
  return [
    {
      id: 1,
      orderDate: today,
      queueNumber: 1,
      trackingToken: "seed-queue-001",
      customerName: "ลูกค้าคิวที่ 1",
      customerPhone: "081-000-0001",
      deliveryAddress: "โซนหอพัก A",
      customerNote: "",
      subtotalAmount: 69,
      deliveryFee: 0,
      totalAmount: 69,
      slipImageUrl: null,
      status: "preparing",
      cancelReason: null,
      review: null,
      createdAt: new Date(now - 18 * 60 * 1000).toISOString(),
      statusTimestamps: {
        pending: new Date(now - 18 * 60 * 1000).toISOString(),
        preparing: new Date(now - 15 * 60 * 1000).toISOString(),
      },
      items: [],
    },
    {
      id: 2,
      orderDate: today,
      queueNumber: 2,
      trackingToken: "seed-queue-002",
      customerName: "ลูกค้าคิวที่ 2",
      customerPhone: "081-000-0002",
      deliveryAddress: "โซนหอพัก B",
      customerNote: "",
      subtotalAmount: 108,
      deliveryFee: 0,
      totalAmount: 108,
      slipImageUrl: null,
      status: "preparing",
      cancelReason: null,
      review: null,
      createdAt: new Date(now - 11 * 60 * 1000).toISOString(),
      statusTimestamps: {
        pending: new Date(now - 11 * 60 * 1000).toISOString(),
        preparing: new Date(now - 9 * 60 * 1000).toISOString(),
      },
      items: [],
    },
    {
      id: 3,
      orderDate: today,
      queueNumber: 3,
      trackingToken: "seed-queue-003",
      customerName: "ลูกค้าคิวที่ 3",
      customerPhone: "081-000-0003",
      deliveryAddress: "โซนหอพัก C",
      customerNote: "",
      subtotalAmount: 129,
      deliveryFee: 0,
      totalAmount: 129,
      slipImageUrl: null,
      status: "pending",
      cancelReason: null,
      review: null,
      createdAt: new Date(now - 4 * 60 * 1000).toISOString(),
      statusTimestamps: {
        pending: new Date(now - 4 * 60 * 1000).toISOString(),
      },
      items: [],
    },
  ];
}

function readStoredOrders() {
  const today = getTodayDateTH();
  if (typeof window === "undefined") {
    return createInitialMockOrders(today);
  }

  try {
    const raw = window.localStorage.getItem(ORDERS_STORAGE_KEY);
    if (!raw) {
      const seeded = createInitialMockOrders(today);
      window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      const seeded = createInitialMockOrders(today);
      window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    return parsed;
  } catch {
    return createInitialMockOrders(today);
  }
}

function saveStoredOrders(orders) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
  } catch {
    // Fallback when large Base64 slip images exceed localStorage ~5MB quota:
    // strip older slip previews first so the newly created order never crashes checkout.
    try {
      const compacted = orders.map((order, idx) =>
        idx === orders.length - 1 ? order : { ...order, slipImageUrl: null }
      );
      window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(compacted));
    } catch {
      const withoutSlips = orders.map((order) => ({ ...order, slipImageUrl: null }));
      window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(withoutSlips));
    }
  }
}

function readMyOrderTokens() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(MY_TOKENS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function recordMyOrderToken(token) {
  if (typeof window === "undefined") return;
  try {
    const current = readMyOrderTokens();
    const next = [token, ...current.filter((t) => t !== token)].slice(0, 20);
    window.localStorage.setItem(MY_TOKENS_STORAGE_KEY, JSON.stringify(next));
    window.localStorage.setItem(LATEST_TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage errors
  }
}

function generateTrackingToken() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function formatQueueCode(queueNumber) {
  return String(queueNumber).padStart(3, "0");
}

export function getActiveQueueCount() {
  const today = getTodayDateTH();
  const orders = readStoredOrders();
  return orders.filter(
    (order) => order.orderDate === today && ACTIVE_QUEUE_STATUSES.has(order.status)
  ).length;
}

export function getLatestOrderToken() {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(LATEST_TOKEN_STORAGE_KEY);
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
 * Privacy-safe: only returns orders placed from THIS device (never exposes other customers' orders).
 */
export function getMyOrders() {
  const myTokens = new Set(readMyOrderTokens());
  if (myTokens.size === 0) return [];
  const orders = readStoredOrders();
  return orders
    .filter((order) => myTokens.has(order.trackingToken))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export function getOrderByToken(token) {
  if (!token) return null;
  const orders = readStoredOrders();
  const order = orders.find((item) => item.trackingToken === token);
  if (!order) return null;

  const queuesAhead = ACTIVE_QUEUE_STATUSES.has(order.status)
    ? orders.filter(
        (other) =>
          other.orderDate === order.orderDate &&
          other.queueNumber < order.queueNumber &&
          ACTIVE_QUEUE_STATUSES.has(other.status)
      ).length
    : 0;

  return {
    ...order,
    queuesAhead,
  };
}

/**
 * Validates Thai phone numbers (9-10 digits starting with 0 after stripping spaces/hyphens).
 */
export function isValidThaiPhone(phone) {
  const digits = String(phone || "").replace(/[\s-]/g, "");
  return /^0\d{8,9}$/.test(digits);
}

/**
 * Payload contract follows server-authoritative pricing:
 * items only pass { menuItemId, selectedOptionIds, quantity, itemNote }.
 */
export async function createOrder(payload) {
  const shop = getShopSettings();
  if (!shop.isOpen) {
    throw new Error("ขณะนี้ร้านปิดรับออเดอร์ชั่วคราว");
  }

  const customerName = (payload.customerName || "").trim();
  const customerPhone = (payload.customerPhone || "").trim();
  const deliveryAddress = (payload.deliveryAddress || "").trim();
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

  const { resolvedItems, subtotalAmount } = resolveOrderItemsFromCatalog(payload.items);
  const deliveryZone = getDeliveryZoneById(payload.deliveryZone);
  const deliveryFee = calculateDeliveryFee(deliveryZone.id);
  const totalAmount = subtotalAmount + deliveryFee;

  const today = getTodayDateTH();
  const existingOrders = readStoredOrders();
  const todayOrders = existingOrders.filter((o) => o.orderDate === today);
  const maxQueue = todayOrders.reduce((max, o) => Math.max(max, o.queueNumber), 0);
  const createdAt = new Date().toISOString();
  const trackingToken = generateTrackingToken();

  const newOrder = {
    id: existingOrders.reduce((max, o) => Math.max(max, o.id), 0) + 1,
    orderDate: today,
    queueNumber: maxQueue + 1,
    trackingToken,
    customerName,
    customerPhone,
    deliveryAddress,
    deliveryZone: deliveryZone.id,
    deliveryZoneLabel: deliveryZone.label,
    customerNote,
    subtotalAmount,
    deliveryFee,
    totalAmount,
    slipImageUrl,
    status: "pending",
    cancelReason: null,
    review: null,
    createdAt,
    statusTimestamps: {
      pending: createdAt,
    },
    items: resolvedItems,
  };

  const updatedOrders = [...existingOrders, newOrder];
  saveStoredOrders(updatedOrders);
  saveCustomerProfile({ customerName, customerPhone, deliveryAddress });
  recordMyOrderToken(trackingToken);

  return getOrderByToken(trackingToken);
}

export async function submitOrderReview(token, { rating, comment }) {
  const numericRating = Number(rating);
  if (!numericRating || numericRating < 1 || numericRating > 5) {
    throw new Error("กรุณาให้คะแนน 1 ถึง 5 ดาว");
  }

  const orders = readStoredOrders();
  const targetIndex = orders.findIndex((item) => item.trackingToken === token);
  if (targetIndex === -1) {
    throw new Error("ไม่พบคำสั่งซื้อนี้");
  }

  const review = {
    rating: numericRating,
    comment: (comment || "").trim(),
    createdAt: new Date().toISOString(),
  };

  const updated = orders.map((order, idx) =>
    idx === targetIndex ? { ...order, review } : order
  );
  saveStoredOrders(updated);

  return getOrderByToken(token);
}
