const express = require("express");
const adminFinanceController = require("../controllers/adminFinanceController");
const { requireAdminAuth } = require("../middlewares/adminAuthMiddleware");

const router = express.Router();

router.get(
  "/finance/overview",
  requireAdminAuth,
  adminFinanceController.getOverview
);
router.post(
  "/finance/transactions",
  requireAdminAuth,
  adminFinanceController.createTransaction
);
router.delete(
  "/finance/transactions/:id",
  requireAdminAuth,
  adminFinanceController.deleteTransaction
);
router.patch(
  "/finance/menu-costs/:menuItemId",
  requireAdminAuth,
  adminFinanceController.updateMenuCostPrice
);

module.exports = router;
