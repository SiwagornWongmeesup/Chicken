require("dotenv/config");
const path = require("path");
const express = require("express");
const cors = require("cors");
const shopRoutes = require("./routes/shopRoutes");
const orderRoutes = require("./routes/orderRoutes");

const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    credentials: true,
  })
);
app.use(express.json({ limit: "8mb" }));
app.use("/uploads", express.static(path.join(__dirname, "..", "uploads")));

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "luckyahome-backend",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api", shopRoutes);
app.use("/api", orderRoutes);

app.use((err, _req, res, _next) => {
  if (err?.type === "entity.too.large") {
    return res.status(413).json({
      ok: false,
      error: "ขนาดไฟล์รูปสลิปใหญ่เกินไป (รองรับไม่เกิน 5 MB)",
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

app.listen(PORT, () => {
  console.log(`Luckyahome Express backend running on http://localhost:${PORT}`);
});
