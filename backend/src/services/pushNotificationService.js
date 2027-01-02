const adminPushRepository = require("../repositories/adminPushRepository");

const PUSH_TTL_SECONDS = 300;
let webpushPromise = null;
let configuredSignature = null;

function createHttpError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

/**
 * Loads `web-push` (v4+ is ESM-only) via dynamic import() so it works in
 * CommonJS on both Node 20/22 (Vercel) and Node 24 (local dev).
 */
async function getWebPush() {
  if (!webpushPromise) {
    webpushPromise = import("web-push").then((mod) => mod.default || mod);
  }
  return webpushPromise;
}

async function getVapidConfig() {
  const publicKey = String(process.env.VAPID_PUBLIC_KEY || "").trim();
  const privateKey = String(process.env.VAPID_PRIVATE_KEY || "").trim();
  const subject =
    String(process.env.VAPID_SUBJECT || "").trim() ||
    "mailto:admin@luckyahome.local";

  if (!publicKey || !privateKey) {
    return null;
  }

  const webpush = await getWebPush();
  const signature = `${subject}|${publicKey}|${privateKey}`;
  if (configuredSignature !== signature) {
    try {
      webpush.setVapidDetails(subject, publicKey, privateKey);
      configuredSignature = signature;
    } catch (err) {
      console.error("[WebPush] VAPID keys ไม่ถูกต้อง:", err?.message || err);
      return null;
    }
  }

  return { publicKey, privateKey, subject, webpush };
}

function formatQueueCode(queueNumber) {
  return String(Number(queueNumber) || 0).padStart(3, "0");
}

function formatMoneyTHB(amount) {
  return `฿${Number(amount || 0).toLocaleString("th-TH")}`;
}

function truncateText(text, maxLength) {
  const value = String(text || "").trim();
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength - 1)}…`;
}

async function getPushStatus() {
  const vapid = await getVapidConfig();
  const deviceCount = await adminPushRepository.countSubscriptions();

  return {
    configured: Boolean(vapid),
    publicKey: vapid ? vapid.publicKey : null,
    deviceCount,
  };
}

async function subscribeDevice({ adminId, subscription, userAgent }) {
  const vapid = await getVapidConfig();
  if (!vapid) {
    throw createHttpError(
      "ยังไม่ได้ตั้งค่า VAPID_PUBLIC_KEY และ VAPID_PRIVATE_KEY ในเซิร์ฟเวอร์",
      503
    );
  }

  const endpoint = String(subscription?.endpoint || "").trim();
  const p256dh = String(subscription?.keys?.p256dh || "").trim();
  const auth = String(subscription?.keys?.auth || "").trim();

  if (!endpoint.startsWith("https://") || !p256dh || !auth) {
    throw createHttpError("ข้อมูลอุปกรณ์สำหรับรับแจ้งเตือนไม่ถูกต้อง", 400);
  }

  await adminPushRepository.upsertSubscription({
    adminId,
    endpoint,
    p256dh,
    auth,
    userAgent: truncateText(userAgent || "", 300),
  });

  const deviceCount = await adminPushRepository.countSubscriptions();
  return {
    subscribed: true,
    deviceCount,
  };
}

async function unsubscribeDevice(endpoint) {
  const normalized = String(endpoint || "").trim();
  if (normalized) {
    await adminPushRepository.deleteByEndpoint(normalized);
  }
  const deviceCount = await adminPushRepository.countSubscriptions();
  return {
    subscribed: false,
    deviceCount,
  };
}

async function sendPayloadToAll(payload) {
  const vapid = await getVapidConfig();
  if (!vapid) {
    return { sent: 0, failed: 0, removed: 0 };
  }
  const { webpush } = vapid;

  const rows = await adminPushRepository.findAllSubscriptions();
  if (rows.length === 0) {
    return { sent: 0, failed: 0, removed: 0 };
  }

  const serializedPayload = JSON.stringify(payload);
  const staleEndpoints = [];
  let sent = 0;
  let failed = 0;

  await Promise.allSettled(
    rows.map(async (row) => {
      const pushSubscription = {
        endpoint: row.endpoint,
        keys: {
          p256dh: row.p256dh,
          auth: row.auth,
        },
      };

      try {
        await webpush.sendNotification(pushSubscription, serializedPayload, {
          TTL: PUSH_TTL_SECONDS,
          urgency: "high",
        });
        sent += 1;
      } catch (err) {
        failed += 1;
        const statusCode = Number(err?.statusCode);
        if (statusCode === 404 || statusCode === 410) {
          staleEndpoints.push(row.endpoint);
        } else {
          console.error(
            `[WebPush] ส่งแจ้งเตือนไม่สำเร็จ (HTTP ${statusCode || "ERR"}):`,
            err?.message || err
          );
        }
      }
    })
  );

  let removed = 0;
  if (staleEndpoints.length > 0) {
    removed = await adminPushRepository.deleteByEndpoints(staleEndpoints);
  }

  return { sent, failed, removed };
}

async function sendTestNotification() {
  const vapid = await getVapidConfig();
  if (!vapid) {
    throw createHttpError(
      "ยังไม่ได้ตั้งค่า VAPID Keys ใน backend/.env",
      503
    );
  }

  const deviceCount = await adminPushRepository.countSubscriptions();
  if (deviceCount === 0) {
    throw createHttpError(
      "ยังไม่มีอุปกรณ์ที่เปิดรับแจ้งเตือน กรุณากดเปิดรับแจ้งเตือนก่อนทดสอบ",
      400
    );
  }

  return sendPayloadToAll({
    title: "🔔 ทดสอบแจ้งเตือน Luckyahome",
    body: "การแจ้งเตือนออเดอร์บนอุปกรณ์นี้พร้อมใช้งานแล้ว! แตะเพื่อเปิดหน้ารายการออเดอร์",
    url: "/admin352/orders",
    tag: `luckyahome-test-${Date.now()}`,
  });
}

/**
 * Non-blocking push notification when a new customer order is created.
 * Never throws so checkout is never disrupted.
 */
async function notifyNewOrder(order) {
  try {
    if (!order) return { sent: 0, failed: 0, removed: 0 };

    const queueCode = formatQueueCode(order.queueNumber);
    const itemsBrief =
      Array.isArray(order.items) && order.items.length > 0
        ? order.items
            .map((item) => `${item.itemNameSnapshot} x${item.quantity}`)
            .join(", ")
        : "มีรายการอาหารใหม่";

    return await sendPayloadToAll({
      title: `🍗 ออเดอร์ใหม่! คิว #${queueCode} (${formatMoneyTHB(order.totalAmount)})`,
      body: truncateText(`${order.customerName || "ลูกค้า"} • ${itemsBrief}`, 160),
      url: "/admin352/orders",
      tag: `luckyahome-order-${order.id}`,
    });
  } catch (err) {
    console.error("[WebPush] notifyNewOrder error:", err?.message || err);
    return { sent: 0, failed: 0, removed: 0 };
  }
}

/**
 * Non-blocking push notification when a customer submits a review.
 */
async function notifyNewReview(order) {
  try {
    if (!order?.review) return { sent: 0, failed: 0, removed: 0 };

    const queueCode = formatQueueCode(order.queueNumber);
    const rating = Math.min(5, Math.max(1, Number(order.review.rating) || 0));
    const comment = String(order.review.comment || "").trim();

    return await sendPayloadToAll({
      title: `⭐ รีวิวใหม่ ${rating}/5 ดาว — คิว #${queueCode}`,
      body: truncateText(
        comment
          ? `${order.customerName || "ลูกค้า"}: "${comment}"`
          : `${order.customerName || "ลูกค้า"} ให้คะแนน ${rating} ดาว`,
        160
      ),
      url: "/admin352/reviews",
      tag: `luckyahome-review-${order.id}`,
    });
  } catch (err) {
    console.error("[WebPush] notifyNewReview error:", err?.message || err);
    return { sent: 0, failed: 0, removed: 0 };
  }
}

module.exports = {
  getPushStatus,
  subscribeDevice,
  unsubscribeDevice,
  sendTestNotification,
  notifyNewOrder,
  notifyNewReview,
};
