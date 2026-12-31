const express = require("express");
const adminMenuController = require("../controllers/adminMenuController");
const { requireAdminAuth } = require("../middlewares/adminAuthMiddleware");

const router = express.Router();

router.get("/menu", requireAdminAuth, adminMenuController.getCatalog);

router.post(
  "/menu/categories",
  requireAdminAuth,
  adminMenuController.createCategory
);
router.patch(
  "/menu/categories/:id",
  requireAdminAuth,
  adminMenuController.updateCategory
);
router.delete(
  "/menu/categories/:id",
  requireAdminAuth,
  adminMenuController.deleteCategory
);

router.post("/menu/items", requireAdminAuth, adminMenuController.createMenuItem);
router.patch(
  "/menu/items/:id",
  requireAdminAuth,
  adminMenuController.updateMenuItem
);
router.patch(
  "/menu/items/:id/availability",
  requireAdminAuth,
  adminMenuController.updateMenuItemAvailability
);
router.delete(
  "/menu/items/:id",
  requireAdminAuth,
  adminMenuController.deleteMenuItem
);

router.post(
  "/menu/items/:menuItemId/option-groups",
  requireAdminAuth,
  adminMenuController.createOptionGroup
);
router.post(
  "/menu/items/:menuItemId/option-groups/clone",
  requireAdminAuth,
  adminMenuController.cloneOptionGroups
);
router.patch(
  "/menu/option-groups/:id",
  requireAdminAuth,
  adminMenuController.updateOptionGroup
);
router.delete(
  "/menu/option-groups/:id",
  requireAdminAuth,
  adminMenuController.deleteOptionGroup
);

router.post(
  "/menu/option-groups/:groupId/options",
  requireAdminAuth,
  adminMenuController.createOption
);
router.patch(
  "/menu/options/:id",
  requireAdminAuth,
  adminMenuController.updateOption
);
router.patch(
  "/menu/options/:id/availability",
  requireAdminAuth,
  adminMenuController.updateOptionAvailability
);
router.delete(
  "/menu/options/:id",
  requireAdminAuth,
  adminMenuController.deleteOption
);

module.exports = router;
