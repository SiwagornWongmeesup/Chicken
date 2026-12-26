const shopService = require("../services/shopService");

async function getShop(_req, res, next) {
  try {
    const data = await shopService.getShopOverview();
    res.json({ ok: true, ...data });
  } catch (err) {
    next(err);
  }
}

async function getMenu(_req, res, next) {
  try {
    const data = await shopService.getMenuCatalog();
    res.json({ ok: true, ...data });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getShop,
  getMenu,
};
