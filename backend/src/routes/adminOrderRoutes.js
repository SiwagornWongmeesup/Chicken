const express = require("express");
const adminOrderController = require("../controllers/adminOrderController");
const { requireAdminAuth } = require("../middlewares/adminAuthMiddleware");

const router = express.Router();

router.get("/orders", requireAdminAuth, adminOrderController.listOrders);
router.patch(
  "/orders/:id/status",
  requireAdminAuth,
  adminOrderController.updateOrderStatus
);

module.exports = router;
