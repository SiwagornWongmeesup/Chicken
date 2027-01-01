const { z } = require("zod");
const adminSettingsService = require("../services/adminSettingsService");

const updateSettingsSchema = z.object({
  shopName: z
    .string()
    .trim()
    .min(1, "กรุณากรอกชื่อร้านค้า")
    .max(120, "ชื่อร้านค้าต้องไม่เกิน 120 ตัวอักษร"),
  tagline: z
    .string()
    .max(200, "คำโปรยต้องไม่เกิน 200 ตัวอักษร")
    .optional()
    .default(""),
  heroTitle: z
    .string()
    .max(200, "ข้อความหัวหน้าแรกต้องไม่เกิน 200 ตัวอักษร")
    .optional()
    .default(""),
  bankName: z
    .string()
    .trim()
    .min(1, "กรุณากรอกชื่อธนาคารรับโอนเงิน")
    .max(120, "ชื่อธนาคารต้องไม่เกิน 120 ตัวอักษร"),
  bankShortCode: z
    .string()
    .trim()
    .min(1, "กรุณากรอกรหัสย่อธนาคาร (เช่น SCB, KBANK)")
    .max(20, "รหัสย่อธนาคารต้องไม่เกิน 20 ตัวอักษร"),
  bankAccountNumber: z
    .string()
    .trim()
    .min(9, "กรุณากรอกเลขที่บัญชีธนาคารให้ถูกต้อง")
    .max(50, "เลขที่บัญชีธนาคารต้องไม่เกิน 50 ตัวอักษร"),
  bankAccountName: z
    .string()
    .trim()
    .min(1, "กรุณากรอกชื่อบัญชีธนาคาร")
    .max(120, "ชื่อบัญชีต้องไม่เกิน 120 ตัวอักษร"),
});

const toggleOpenStatusSchema = z.object({
  isOpen: z.boolean({
    error: "กรุณาระบุสถานะเปิด–ปิดร้านเป็น true หรือ false",
  }),
});

function formatZodError(error) {
  const firstIssue = error.issues?.[0];
  return firstIssue?.message || "ข้อมูลที่ส่งมาไม่ถูกต้อง";
}

async function getSettings(_req, res, next) {
  try {
    const result = await adminSettingsService.getAdminSettings();
    return res.json({
      ok: true,
      ...result,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateSettings(req, res, next) {
  try {
    const parsed = updateSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: formatZodError(parsed.error),
      });
    }

    const shop = await adminSettingsService.updateAdminSettings(parsed.data);
    return res.json({
      ok: true,
      shop,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateOpenStatus(req, res, next) {
  try {
    const parsed = toggleOpenStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: formatZodError(parsed.error),
      });
    }

    const shop = await adminSettingsService.toggleShopOpenStatus(
      parsed.data.isOpen
    );
    return res.json({
      ok: true,
      shop,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getSettings,
  updateSettings,
  updateOpenStatus,
};
