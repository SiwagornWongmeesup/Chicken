const { z } = require("zod");
const adminReviewService = require("../services/adminReviewService");

const listReviewsQuerySchema = z.object({
  rating: z.enum(["all", "1", "2", "3", "4", "5"]).optional().default("all"),
  hasComment: z
    .enum(["true", "false", "1", "0"])
    .optional()
    .transform((v) => v === "true" || v === "1"),
  search: z.string().max(100).optional().default(""),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

function formatZodError(error) {
  const firstIssue = error.issues?.[0];
  return firstIssue?.message || "พารามิเตอร์ไม่ถูกต้อง";
}

async function listReviews(req, res, next) {
  try {
    const parsed = listReviewsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: formatZodError(parsed.error),
      });
    }

    const result = await adminReviewService.listReviews(parsed.data);
    return res.json({
      ok: true,
      ...result,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listReviews,
};
