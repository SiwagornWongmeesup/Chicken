const { z } = require("zod");
const orderService = require("../services/orderService");

const orderItemSchema = z.object({
  menuItemId: z.coerce.number().int().positive(),
  selectedOptionIds: z.array(z.coerce.number().int().positive()).default([]),
  quantity: z.coerce.number().int().min(1).max(99),
  itemNote: z.string().max(300).optional().default(""),
});

const createOrderSchema = z.object({
  customerName: z.string().trim().min(1, "กรุณากรอกชื่อเล่นลูกค้า").max(120),
  customerPhone: z.string().trim().min(9, "กรุณากรอกเบอร์โทรศัพท์ที่ถูกต้อง").max(30),
  deliveryAddress: z.string().trim().min(1, "กรุณากรอกที่อยู่จัดส่ง").max(1000),
  deliveryZone: z.enum(["nearby", "kittinakorn"]).optional().default("nearby"),
  customerNote: z.string().max(500).optional().default(""),
  slipImageUrl: z.string().min(1, "กรุณาแนบสลิปโอนเงินก่อนกดยืนยันการสั่งซื้อ"),
  items: z.array(orderItemSchema).min(1, "กรุณาเลือกเมนูอาหารอย่างน้อย 1 รายการ"),
});

const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1, "กรุณาให้คะแนน 1 ถึง 5 ดาว").max(5, "กรุณาให้คะแนน 1 ถึง 5 ดาว"),
  comment: z.string().max(500).optional().default(""),
});

const lookupOrdersSchema = z.object({
  tokens: z
    .array(z.string().trim().min(1))
    .max(10, "ดึงประวัติได้สูงสุดครั้งละ 10 ออเดอร์")
    .default([]),
});

function formatZodError(error) {
  const firstIssue = error.issues?.[0];
  return firstIssue?.message || "ข้อมูลที่ส่งมาไม่ถูกต้อง";
}

async function createOrder(req, res, next) {
  try {
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: formatZodError(parsed.error),
      });
    }

    const order = await orderService.createOrder(parsed.data);
    return res.status(201).json({ ok: true, order });
  } catch (err) {
    return next(err);
  }
}

async function getOrderByToken(req, res, next) {
  try {
    const order = await orderService.getOrderByToken(req.params.token);
    return res.json({ ok: true, order });
  } catch (err) {
    return next(err);
  }
}

async function lookupOrdersByTokens(req, res, next) {
  try {
    const parsed = lookupOrdersSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: formatZodError(parsed.error),
      });
    }

    const orders = await orderService.getOrdersByTokens(parsed.data.tokens);
    return res.json({ ok: true, orders });
  } catch (err) {
    return next(err);
  }
}

async function submitOrderReview(req, res, next) {
  try {
    const parsed = reviewSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: formatZodError(parsed.error),
      });
    }

    const order = await orderService.submitOrderReview(req.params.token, parsed.data);
    return res.json({ ok: true, order });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createOrder,
  getOrderByToken,
  lookupOrdersByTokens,
  submitOrderReview,
};
