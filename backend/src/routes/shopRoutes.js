const express = require("express");
const shopController = require("../controllers/shopController");

const router = express.Router();

router.get("/shop", shopController.getShop);
router.get("/menu", shopController.getMenu);

module.exports = router;
