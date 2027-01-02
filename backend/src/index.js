require("dotenv/config");
const path = require("path");
const express = require("express");
const cors = require("cors");
const shopRoutes = require("./routes/shopRoutes");
const orderRoutes = require("./routes/orderRoutes");
const adminAuthRoutes = require("./routes/adminAuthRoutes");
const adminOrderRoutes = require("./routes/adminOrderRoutes");
const adminMenuRoutes = require("./routes/adminMenuRoutes");
const adminSettingsRoutes = require("./routes/adminSettingsRoutes");
const adminDashboardRoutes = require("./routes/adminDashboardRoutes");
const adminFinanceRoutes = require("./routes/adminFinanceRoutes");
const adminReviewRoutes = require("./routes/adminReviewRoutes");
const adminAlertRoutes = require("./routes/adminAlertRoutes");
const adminSidebarRoutes = require("./routes/adminSidebarRoutes");
const adminPushRoutes = require("./routes/adminPushRoutes");
const { generalApiLimiter } = require("./middlewares/rateLimitMiddleware");

const app = express();
app.disable("x-powered-by");
const PORT = Number(process.env.PORT) || 4000;
const IS_PRODUCTION = process.env.NODE_ENV === "production";
const LOCAL_DEV_ORIGIN_REGEX = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

const ALLOWED_ORIGINS = new Set(
  String(process.env.FRONTEND_URL || "http://localhost:3000")
    .split(",")
    .map((entry) => entry.trim().replace(/\/+$/, ""))
    .filter(Boolean)
);

function isAllowedOrigin(origin) {
  if (!origin) return true;
  const normalizedOrigin = origin.replace(/\/+$/, "");
  if (ALLOWED_ORIGINS.has(normalizedOrigin)) return true;
  if (!IS_PRODUCTION && LOCAL_DEV_ORIGIN_REGEX.test(normalizedOrigin)) {
    return true;
  }
  return false;
}

app.set("trust proxy", 1);

// Basic HTTP security headers
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

app.use(
  cors({
    origin(origin, callback) {
      if (isAllowedOrigin(origin)) {
        return callback(null, true);
      }

      console.warn(`[CORS Blocked] Origin not allowed: ${origin}`);
      const err = new Error(`Origin ไม่ได้รับอนุญาตตามนโยบาย CORS: ${origin}`);
      err.statusCode = 403;
      return callback(err);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "8mb" }));
app.use(
  "/uploads",
  express.static(path.join(__dirname, "..", "uploads"), {
    maxAge: "7d",
    immutable: true,
  })
);

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "luckyahome-backend",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api", generalApiLimiter);
app.use("/api", shopRoutes);
app.use("/api", orderRoutes);
app.use("/api/admin352", adminAuthRoutes);
app.use("/api/admin352", adminOrderRoutes);
app.use("/api/admin352", adminMenuRoutes);
app.use("/api/admin352", adminSettingsRoutes);
app.use("/api/admin352", adminDashboardRoutes);
app.use("/api/admin352", adminFinanceRoutes);
app.use("/api/admin352", adminReviewRoutes);
app.use("/api/admin352", adminAlertRoutes);
app.use("/api/admin352", adminSidebarRoutes);
app.use("/api/admin352", adminPushRoutes);

app.use((err, _req, res, _next) => {
  if (err?.type === "entity.too.large") {
    return res.status(413).json({
      ok: false,
      error: "ขนาดไฟล์รูปภาพใหญ่เกินไป (รองรับไม่เกิน 5 MB)",
    });
  }

  const statusCode = Number(err?.statusCode) || 500;
  const message =
    statusCode >= 500
      ? "เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์"
      : err?.message || "คำขอไม่ถูกต้อง";

  if (statusCode >= 500) {
    console.error("[API Error]", err);
  }

  return res.status(statusCode).json({
    ok: false,
    error: message,
  });
});

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Luckyahome Express backend running on http://localhost:${PORT}`);
  });
}

module.exports = app;
