const { z } = require("zod");
const adminAlertService = require("../services/adminAlertService");

const updateAlertSchema = z.object({
  enabled: z.boolean({
    error: "กรุณาระบุสถานะเปิด–ปิดประกาศเป็น true หรือ false",
  }),
  title: z
    .string()
    .max(120, "หัวข้อประกาศต้องไม่เกิน 120 ตัวอักษร")
    .optional()
    .default(""),
  message: z
    .string()
    .max(20000, "เนื้อหาประกาศยาวเกินกำหนด")
    .optional()
    .default(""),
  forceReshow: z.boolean().optional().default(false),
});

const uploadImageSchema = z.object({
  imageDataUrl: z
    .string()
    .min(1, "กรุณาเลือกไฟล์รูปภาพที่ต้องการแทรก"),
});

function formatZodError(error) {
  const firstIssue = error.issues?.[0];
  return firstIssue?.message || "ข้อมูลที่ส่งมาไม่ถูกต้อง";
}

async function getAlerts(_req, res, next) {
  try {
    const announcement = await adminAlertService.getAlertSettings();
    return res.json({
      ok: true,
      announcement,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateAlerts(req, res, next) {
  try {
    const parsed = updateAlertSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: formatZodError(parsed.error),
      });
    }

    const announcement = await adminAlertService.updateAlertSettings(parsed.data);
    return res.json({
      ok: true,
      announcement,
    });
  } catch (err) {
    return next(err);
  }
}

async function uploadImage(req, res, next) {
  try {
    const parsed = uploadImageSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: formatZodError(parsed.error),
      });
    }

    const result = await adminAlertService.uploadAnnouncementImage(
      parsed.data.imageDataUrl
    );
    return res.status(201).json({
      ok: true,
      ...result,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getAlerts,
  updateAlerts,
  uploadImage,
};
