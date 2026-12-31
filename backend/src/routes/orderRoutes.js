const express = require("express");
const orderController = require("../controllers/orderController");
const { createOrderLimiter } = require("../middlewares/rateLimitMiddleware");

const router = express.Router();

router.post("/orders", createOrderLimiter, orderController.createOrder);
router.get("/orders/:token", orderController.getOrderByToken);
router.post("/orders/:token/review", orderController.submitOrderReview);

module.exports = router;
