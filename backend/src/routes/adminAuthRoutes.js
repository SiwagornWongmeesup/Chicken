const express = require("express");
const adminAuthController = require("../controllers/adminAuthController");
const { requireAdminAuth } = require("../middlewares/adminAuthMiddleware");
const {
  adminLoginLimiter,
  adminOtpLimiter,
} = require("../middlewares/rateLimitMiddleware");

const router = express.Router();

router.post("/auth/login", adminLoginLimiter, adminAuthController.login);
router.post("/auth/logout", adminAuthController.logout);
router.get("/auth/me", requireAdminAuth, adminAuthController.me);
router.post(
  "/auth/forgot-password",
  adminOtpLimiter,
  adminAuthController.forgotPassword
);
router.post(
  "/auth/reset-password",
  adminOtpLimiter,
  adminAuthController.resetPassword
);

module.exports = router;
