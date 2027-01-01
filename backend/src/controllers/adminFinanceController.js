const { z } = require("zod");
const adminFinanceService = require("../services/adminFinanceService");

const MONTH_REGEX = /^\d{4}-\d{2}$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const overviewQuerySchema = z.object({
  preset: z
    .enum(["today", "7d", "30d", "this_month", "custom"])
    .optional()
    .default("this_month"),
  startDate: z
    .string()
    .regex(DATE_REGEX, "รูปแบบวันที่เริ่มต้นไม่ถูกต้อง (YYYY-MM-DD)")
    .optional(),
  endDate: z
    .string()
    .regex(DATE_REGEX, "รูปแบบวันที่สิ้นสุดไม่ถูกต้อง (YYYY-MM-DD)")
    .optional(),
  month: z
    .string()
    .regex(MONTH_REGEX, "รูปแบบเดือนไม่ถูกต้อง (YYYY-MM)")
    .optional(),
});

const createTransactionSchema = z.object({
  transactionDate: z
    .string()
    .regex(DATE_REGEX, "กรุณาเลือกวันที่ให้ถูกต้อง (YYYY-MM-DD)"),
  type: z.enum(["income", "expense"], {
    error: "ประเภทรายการต้องเป็น income หรือ expense",
  }),
  category: z
    .string()
    .trim()
    .min(1, "กรุณาเลือกหมวดหมู่")
    .max(60, "ชื่อหมวดหมู่ต้องไม่เกิน 60 ตัวอักษร"),
  title: z
    .string()
    .trim()
    .min(1, "กรุณากรอกรายการหรือหมายเหตุ")
    .max(200, "รายละเอียดต้องไม่เกิน 200 ตัวอักษร"),
  amount: z.coerce
    .number({ error: "กรุณากรอกจำนวนเงินเป็นตัวเลข" })
    .positive("จำนวนเงินต้องมากกว่า 0 บาท")
    .max(10_000_000, "จำนวนเงินสูงเกินกำหนด"),
});

const idParamSchema = z.coerce
  .number()
  .int("รหัสรายการไม่ถูกต้อง")
  .positive("รหัสรายการไม่ถูกต้อง");

const updateMenuCostSchema = z.object({
  costPrice: z.coerce
    .number({ error: "กรุณากรอกต้นทุนเป็นตัวเลข" })
    .min(0, "ต้นทุนต่อชิ้นต้องไม่ติดลบ")
    .max(100_000, "ต้นทุนต่อชิ้นสูงเกินกำหนด"),
});

function formatZodError(error) {
  const firstIssue = error.issues?.[0];
  return firstIssue?.message || "ข้อมูลที่ส่งมาไม่ถูกต้อง";
}

async function getOverview(req, res, next) {
  try {
    const parsed = overviewQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: formatZodError(parsed.error),
      });
    }

    const overview = await adminFinanceService.getFinanceOverview(parsed.data);
    return res.json({
      ok: true,
      ...overview,
    });
  } catch (err) {
    return next(err);
  }
}

async function createTransaction(req, res, next) {
  try {
    const parsed = createTransactionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: formatZodError(parsed.error),
      });
    }

    const transaction = await adminFinanceService.createTransaction(parsed.data);
    return res.status(201).json({
      ok: true,
      transaction,
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteTransaction(req, res, next) {
  try {
    const parsedId = idParamSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      return res.status(400).json({
        ok: false,
        error: formatZodError(parsedId.error),
      });
    }

    const deleted = await adminFinanceService.deleteTransaction(parsedId.data);
    return res.json({
      ok: true,
      deleted,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateMenuCostPrice(req, res, next) {
  try {
    const parsedId = idParamSchema.safeParse(req.params.menuItemId);
    if (!parsedId.success) {
      return res.status(400).json({
        ok: false,
        error: formatZodError(parsedId.error),
      });
    }

    const parsedBody = updateMenuCostSchema.safeParse(req.body);
    if (!parsedBody.success) {
      return res.status(400).json({
        ok: false,
        error: formatZodError(parsedBody.error),
      });
    }

    const menu = await adminFinanceService.updateMenuCostPrice({
      menuItemId: parsedId.data,
      costPrice: parsedBody.data.costPrice,
    });

    return res.json({
      ok: true,
      menu,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getOverview,
  createTransaction,
  deleteTransaction,
  updateMenuCostPrice,
};
