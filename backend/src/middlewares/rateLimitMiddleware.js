const MAX_TRACKED_KEYS = 50_000;

function getClientIp(req) {
  const rawIp = req.ip || req.socket?.remoteAddress || "unknown";
  return String(rawIp).replace(/^::ffff:/, "");
}

function pruneStore(store, now) {
  for (const [key, entry] of store.entries()) {
    if (entry.resetAt <= now) {
      store.delete(key);
    }
  }

  // Cap memory usage if an attacker floods requests from many distinct IPs
  if (store.size >= MAX_TRACKED_KEYS) {
    const excess = store.size - Math.floor(MAX_TRACKED_KEYS * 0.8);
    let removed = 0;
    for (const key of store.keys()) {
      store.delete(key);
      removed += 1;
      if (removed >= excess) break;
    }
  }
}

/**
 * In-memory Fixed Window Counter rate limiter middleware.
 * Suitable for single-instance Node.js servers; swap store to Redis for multi-instance scaling.
 */
function createRateLimiter({ keyPrefix, windowMs, maxRequests, message }) {
  const store = new Map();

  const cleanupIntervalMs = Math.min(windowMs, 60_000);
  const cleanupTimer = setInterval(() => {
    pruneStore(store, Date.now());
  }, cleanupIntervalMs);
  if (typeof cleanupTimer.unref === "function") {
    cleanupTimer.unref();
  }

  return function rateLimitMiddleware(req, res, next) {
    const now = Date.now();
    const key = `${keyPrefix}:${getClientIp(req)}`;
    let entry = store.get(key);

    if (!entry || entry.resetAt <= now) {
      if (store.size >= MAX_TRACKED_KEYS) {
        pruneStore(store, now);
      }
      entry = { count: 1, resetAt: now + windowMs };
      store.set(key, entry);
    } else {
      entry.count += 1;
    }

    const remaining = Math.max(0, maxRequests - entry.count);
    const resetUnixSeconds = Math.ceil(entry.resetAt / 1000);

    res.setHeader("X-RateLimit-Limit", String(maxRequests));
    res.setHeader("X-RateLimit-Remaining", String(remaining));
    res.setHeader("X-RateLimit-Reset", String(resetUnixSeconds));

    if (entry.count > maxRequests) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((entry.resetAt - now) / 1000)
      );
      res.setHeader("Retry-After", String(retryAfterSeconds));
      return res.status(429).json({
        ok: false,
        error: message,
      });
    }

    return next();
  };
}

const generalApiLimiter = createRateLimiter({
  keyPrefix: "api_general",
  windowMs: 60 * 1000, // 1 minute
  maxRequests: 120,
  message: "คุณส่งคำขอถี่เกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง",
});

const createOrderLimiter = createRateLimiter({
  keyPrefix: "order_create",
  windowMs: 10 * 60 * 1000, // 10 minutes
  maxRequests: 10,
  message: "มีการส่งคำสั่งซื้อถี่เกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง",
});

const adminLoginLimiter = createRateLimiter({
  keyPrefix: "admin_login",
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 10,
  message: "พยายามเข้าสู่ระบบบ่อยเกินไป กรุณารอ 15 นาทีแล้วลองใหม่อีกครั้ง",
});

const adminOtpLimiter = createRateLimiter({
  keyPrefix: "admin_otp",
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 5,
  message: "มีการขอหรือยืนยันรหัส OTP บ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่",
});

module.exports = {
  createRateLimiter,
  generalApiLimiter,
  createOrderLimiter,
  adminLoginLimiter,
  adminOtpLimiter,
};
