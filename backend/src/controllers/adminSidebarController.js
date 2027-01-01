const adminSidebarService = require("../services/adminSidebarService");

async function getSidebarBadges(req, res, next) {
  try {
    const reviewsSince =
      typeof req.query.reviewsSince === "string"
        ? req.query.reviewsSince
        : undefined;

    const badges = await adminSidebarService.getSidebarBadges({ reviewsSince });
    return res.json({
      ok: true,
      badges,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getSidebarBadges,
};
