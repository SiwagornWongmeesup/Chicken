const express = require("express");
const adminAlertController = require("../controllers/adminAlertController");
const { requireAdminAuth } = require("../middlewares/adminAuthMiddleware");

const router = express.Router();

router.get("/alerts", requireAdminAuth, adminAlertController.getAlerts);
router.patch("/alerts", requireAdminAuth, adminAlertController.updateAlerts);
router.post(
  "/alerts/upload-image",
  requireAdminAuth,
  adminAlertController.uploadImage
);

module.exports = router;
