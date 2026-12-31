const adminAuthService = require("../services/adminAuthService");

function parseCookies(cookieHeader) {
  if (!cookieHeader || typeof cookieHeader !== "string") return {};

  return cookieHeader.split(";").reduce((acc, part) => {
    const eqIndex = part.indexOf("=");
    if (eqIndex <= 0) return acc;

    const key = part.slice(0, eqIndex).trim();
    const rawValue = part.slice(eqIndex + 1).trim();
    if (!key) return acc;

    try {
      acc[key] = decodeURIComponent(rawValue);
    } catch {
      acc[key] = rawValue;
    }
    return acc;
  }, {});
}

async function requireAdminAuth(req, res, next) {
  try {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[adminAuthService.SESSION_COOKIE_NAME];

    if (!token) {
      return res.status(401).json({
        ok: false,
        error: "กรุณาเข้าสู่ระบบแอดมินก่อนใช้งาน",
      });
    }

    const admin = await adminAuthService.authenticateSessionToken(token);
    if (!admin) {
      return res.status(401).json({
        ok: false,
        error: "เซสชันหมดอายุหรือไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่",
      });
    }

    req.admin = admin;
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  requireAdminAuth,
};
