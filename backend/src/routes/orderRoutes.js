const express = require("express");
const orderController = require("../controllers/orderController");

const router = express.Router();

router.post("/orders", orderController.createOrder);
router.get("/orders/:token", orderController.getOrderByToken);
router.post("/orders/:token/review", orderController.submitOrderReview);

module.exports = router;
