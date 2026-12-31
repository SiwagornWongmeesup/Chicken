const { z } = require("zod");
const adminAuthService = require("../services/adminAuthService");

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email("กรุณากรอกรูปแบบอีเมลที่ถูกต้อง")
    .max(255),
  password: z.string().min(1, "กรุณากรอกรหัสผ่าน").max(200),
});

const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .email("กรุณากรอกรูปแบบอีเมลที่ถูกต้อง")
    .max(255),
});

const resetPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .email("กรุณากรอกรูปแบบอีเมลที่ถูกต้อง")
    .max(255),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "รหัส OTP ต้องเป็นตัวเลข 6 หลัก"),
  newPassword: z
    .string()
    .min(8, "รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร")
    .max(200),
});

function formatZodError(error) {
  return error.issues?.[0]?.message || "ข้อมูลที่ส่งมาไม่ถูกต้อง";
}

function getSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: adminAuthService.SESSION_TTL_SECONDS * 1000,
  };
}

async function login(req, res, next) {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: formatZodError(parsed.error),
      });
    }

    const { admin, token } = await adminAuthService.login(parsed.data);
    res.cookie(
      adminAuthService.SESSION_COOKIE_NAME,
      token,
      getSessionCookieOptions()
    );

    return res.json({ ok: true, admin });
  } catch (err) {
    return next(err);
  }
}

async function logout(_req, res) {
  res.clearCookie(adminAuthService.SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
  return res.json({ ok: true });
}

async function me(req, res) {
  return res.json({ ok: true, admin: req.admin });
}

async function forgotPassword(req, res, next) {
  try {
    const parsed = forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: formatZodError(parsed.error),
      });
    }

    const result = await adminAuthService.requestPasswordResetOtp(parsed.data);
    return res.json({ ok: true, ...result });
  } catch (err) {
    return next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: formatZodError(parsed.error),
      });
    }

    const result = await adminAuthService.resetPasswordWithOtp(parsed.data);
    res.clearCookie(adminAuthService.SESSION_COOKIE_NAME, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    });

    return res.json({ ok: true, ...result });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  login,
  logout,
  me,
  forgotPassword,
  resetPassword,
};
