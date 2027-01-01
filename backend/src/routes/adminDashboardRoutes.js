const express = require("express");
const adminDashboardController = require("../controllers/adminDashboardController");
const { requireAdminAuth } = require("../middlewares/adminAuthMiddleware");

const router = express.Router();

router.get(
  "/dashboard/sales",
  requireAdminAuth,
  adminDashboardController.getSalesDashboard
);

module.exports = router;
