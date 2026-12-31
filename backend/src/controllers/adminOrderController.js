const { z } = require("zod");
const adminOrderService = require("../services/adminOrderService");

const listOrdersQuerySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "รูปแบบวันที่ไม่ถูกต้อง (ต้องเป็น YYYY-MM-DD)")
    .optional(),
  status: z
    .enum([
      "all",
      "pending",
      "preparing",
      "ready",
      "delivering",
      "completed",
      "cancelled",
    ])
    .optional()
    .default("all"),
  search: z.string().max(100).optional().default(""),
});

const orderIdParamSchema = z.coerce
  .number()
  .int("รหัสออเดอร์ไม่ถูกต้อง")
  .positive("รหัสออเดอร์ไม่ถูกต้อง");

const updateOrderStatusBodySchema = z.object({
  status: z.enum(
    ["preparing", "ready", "delivering", "completed", "cancelled"],
    {
      error: "สถานะปลายทางไม่ถูกต้อง",
    }
  ),
  cancelReason: z.string().max(500, "เหตุผลการยกเลิกต้องไม่เกิน 500 ตัวอักษร").optional().default(""),
});

function formatZodError(error) {
  const firstIssue = error.issues?.[0];
  return firstIssue?.message || "ข้อมูลที่ส่งมาไม่ถูกต้อง";
}

async function listOrders(req, res, next) {
  try {
    const parsed = listOrdersQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: formatZodError(parsed.error),
      });
    }

    const result = await adminOrderService.listOrders(parsed.data);
    return res.json({
      ok: true,
      ...result,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateOrderStatus(req, res, next) {
  try {
    const parsedId = orderIdParamSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      return res.status(400).json({
        ok: false,
        error: formatZodError(parsedId.error),
      });
    }

    const parsedBody = updateOrderStatusBodySchema.safeParse(req.body);
    if (!parsedBody.success) {
      return res.status(400).json({
        ok: false,
        error: formatZodError(parsedBody.error),
      });
    }

    const order = await adminOrderService.updateOrderStatus({
      orderId: parsedId.data,
      status: parsedBody.data.status,
      cancelReason: parsedBody.data.cancelReason,
    });

    return res.json({
      ok: true,
      order,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listOrders,
  updateOrderStatus,
};
