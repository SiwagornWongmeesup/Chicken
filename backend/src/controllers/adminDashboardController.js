const { z } = require("zod");
const adminDashboardService = require("../services/adminDashboardService");

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const salesQuerySchema = z.object({
  preset: z
    .enum(["today", "7d", "30d", "this_month", "custom"])
    .optional()
    .default("today"),
  startDate: z
    .string()
    .regex(DATE_REGEX, "รูปแบบวันที่เริ่มต้นไม่ถูกต้อง (YYYY-MM-DD)")
    .optional(),
  endDate: z
    .string()
    .regex(DATE_REGEX, "รูปแบบวันที่สิ้นสุดไม่ถูกต้อง (YYYY-MM-DD)")
    .optional(),
});

function formatZodError(error) {
  const firstIssue = error.issues?.[0];
  return firstIssue?.message || "พารามิเตอร์ไม่ถูกต้อง";
}

async function getSalesDashboard(req, res, next) {
  try {
    const parsed = salesQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: formatZodError(parsed.error),
      });
    }

    const report = await adminDashboardService.getSalesDashboard(parsed.data);
    return res.json({
      ok: true,
      ...report,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getSalesDashboard,
};
