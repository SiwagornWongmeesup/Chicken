const { z } = require("zod");
const pushNotificationService = require("../services/pushNotificationService");

const subscribeSchema = z.object({
  subscription: z.object({
    endpoint: z.string().trim().url("Endpoint ไม่ถูกต้อง"),
    keys: z.object({
      p256dh: z.string().trim().min(1, "ไม่พบ p256dh key"),
      auth: z.string().trim().min(1, "ไม่พบ auth key"),
    }),
  }),
});

const unsubscribeSchema = z.object({
  endpoint: z.string().trim().min(1, "กรุณาระบุ endpoint"),
});

function formatZodError(error) {
  return error.issues?.[0]?.message || "ข้อมูลที่ส่งมาไม่ถูกต้อง";
}

async function getStatus(_req, res, next) {
  try {
    const status = await pushNotificationService.getPushStatus();
    return res.json({ ok: true, ...status });
  } catch (err) {
    return next(err);
  }
}

async function subscribe(req, res, next) {
  try {
    const parsed = subscribeSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: formatZodError(parsed.error),
      });
    }

    const result = await pushNotificationService.subscribeDevice({
      adminId: req.admin.id,
      subscription: parsed.data.subscription,
      userAgent: req.headers["user-agent"] || "",
    });
    return res.status(201).json({ ok: true, ...result });
  } catch (err) {
    return next(err);
  }
}

async function unsubscribe(req, res, next) {
  try {
    const parsed = unsubscribeSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: formatZodError(parsed.error),
      });
    }

    const result = await pushNotificationService.unsubscribeDevice(
      parsed.data.endpoint
    );
    return res.json({ ok: true, ...result });
  } catch (err) {
    return next(err);
  }
}

async function sendTest(_req, res, next) {
  try {
    const result = await pushNotificationService.sendTestNotification();
    return res.json({ ok: true, result });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getStatus,
  subscribe,
  unsubscribe,
  sendTest,
};
