const express = require("express");
const adminSettingsController = require("../controllers/adminSettingsController");
const { requireAdminAuth } = require("../middlewares/adminAuthMiddleware");

const router = express.Router();

router.get("/settings", requireAdminAuth, adminSettingsController.getSettings);
router.patch(
  "/settings",
  requireAdminAuth,
  adminSettingsController.updateSettings
);
router.patch(
  "/settings/open-status",
  requireAdminAuth,
  adminSettingsController.updateOpenStatus
);

module.exports = router;
