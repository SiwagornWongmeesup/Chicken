const express = require("express");
const adminReviewController = require("../controllers/adminReviewController");
const { requireAdminAuth } = require("../middlewares/adminAuthMiddleware");

const router = express.Router();

router.get("/reviews", requireAdminAuth, adminReviewController.listReviews);

module.exports = router;
