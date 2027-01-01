const express = require("express");
const adminSidebarController = require("../controllers/adminSidebarController");
const { requireAdminAuth } = require("../middlewares/adminAuthMiddleware");

const router = express.Router();

router.get(
  "/sidebar-badges",
  requireAdminAuth,
  adminSidebarController.getSidebarBadges
);

module.exports = router;
