const express = require("express");
const adminPushController = require("../controllers/adminPushController");
const { requireAdminAuth } = require("../middlewares/adminAuthMiddleware");

const router = express.Router();

router.get("/push/status", requireAdminAuth, adminPushController.getStatus);
router.post("/push/subscribe", requireAdminAuth, adminPushController.subscribe);
router.delete(
  "/push/unsubscribe",
  requireAdminAuth,
  adminPushController.unsubscribe
);
router.post("/push/test", requireAdminAuth, adminPushController.sendTest);

module.exports = router;
