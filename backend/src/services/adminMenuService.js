const adminMenuRepository = require("../repositories/adminMenuRepository");
const storageService = require("./storageService");
const shopService = require("./shopService");

function withMenuCacheInvalidation(fn) {
  return async (...args) => {
    const result = await fn(...args);
    shopService.invalidateMenuCache();
    return result;
  };
}

function createHttpError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function mapCategoryRow(row, itemCount = 0) {
  return {
    id: Number(row.id),
    name: row.name,
    sortOrder: Number(row.sort_order),
    isActive: Boolean(row.is_active),
    itemCount,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapOptionRow(row) {
  return {
    id: Number(row.id),
    groupId: Number(row.group_id),
    name: row.name,
    extraPrice: Number(row.extra_price),
    allowQuantity: Boolean(row.allow_quantity),
    unitLabel: row.unit_label || "",
    isExclusive: Boolean(row.is_exclusive),
    isAvailable: Boolean(row.is_available),
    sortOrder: Number(row.sort_order),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapOptionGroupRow(row, options = []) {
  return {
    id: Number(row.id),
    menuItemId: Number(row.menu_item_id),
    name: row.name,
    isRequired: Boolean(row.is_required),
    selectionType: row.selection_type,
    minSelections: Number(row.min_selections),
    maxSelections:
      row.max_selections === null || row.max_selections === undefined
        ? null
        : Number(row.max_selections),
    sortOrder: Number(row.sort_order),
    options,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapMenuItemRow(row, optionGroups = []) {
  return {
    id: Number(row.id),
    categoryId: Number(row.category_id),
    name: row.name,
    description: row.description || "",
    price: Number(row.price),
    imageUrl: row.image_url || "",
    badge: row.badge || "",
    isAvailable: Boolean(row.is_available),
    sortOrder: Number(row.sort_order),
    optionGroups,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function normalizeOptionGroupRules({
  selectionType,
  isRequired,
  minSelections,
  maxSelections,
}) {
  const normalizedType = selectionType === "multiple" ? "multiple" : "single";
  const required = Boolean(isRequired);

  if (normalizedType === "single") {
    return {
      selectionType: "single",
      isRequired: required,
      minSelections: required ? 1 : 0,
      maxSelections: 1,
    };
  }

  let min =
    minSelections === null || minSelections === undefined
      ? required
        ? 1
        : 0
      : Number(minSelections);

  if (!Number.isInteger(min) || min < 0) {
    throw createHttpError("จำนวนที่เลือกขั้นต่ำต้องเป็นจำนวนเต็มตั้งแต่ 0 ขึ้นไป", 400);
  }
  if (required && min < 1) {
    min = 1;
  }

  const max =
    maxSelections === null || maxSelections === undefined || maxSelections === ""
      ? null
      : Number(maxSelections);

  if (max !== null) {
    if (!Number.isInteger(max) || max < 1) {
      throw createHttpError("จำนวนที่เลือกได้สูงสุดต้องเป็นจำนวนเต็มตั้งแต่ 1 ขึ้นไป", 400);
    }
    if (max < min) {
      throw createHttpError("จำนวนที่เลือกได้สูงสุดต้องไม่น้อยกว่าจำนวนขั้นต่ำ", 400);
    }
  }

  return {
    selectionType: "multiple",
    isRequired: required || min > 0,
    minSelections: min,
    maxSelections: max,
  };
}

async function getMenuCatalog() {
  const [categoryRows, menuRows, groupRows, optionRows] = await Promise.all([
    adminMenuRepository.findAllCategories(),
    adminMenuRepository.findAllMenuItems(),
    adminMenuRepository.findAllOptionGroups(),
    adminMenuRepository.findAllOptions(),
  ]);

  const optionsByGroupId = new Map();
  for (const row of optionRows) {
    const groupId = Number(row.group_id);
    if (!optionsByGroupId.has(groupId)) {
      optionsByGroupId.set(groupId, []);
    }
    optionsByGroupId.get(groupId).push(mapOptionRow(row));
  }

  const groupsByMenuItemId = new Map();
  for (const row of groupRows) {
    const menuItemId = Number(row.menu_item_id);
    const groupId = Number(row.id);
    if (!groupsByMenuItemId.has(menuItemId)) {
      groupsByMenuItemId.set(menuItemId, []);
    }
    groupsByMenuItemId
      .get(menuItemId)
      .push(mapOptionGroupRow(row, optionsByGroupId.get(groupId) || []));
  }

  const itemCountByCategoryId = new Map();
  let availableItems = 0;
  let unavailableItems = 0;

  const menuItems = menuRows.map((row) => {
    const id = Number(row.id);
    const categoryId = Number(row.category_id);
    itemCountByCategoryId.set(
      categoryId,
      (itemCountByCategoryId.get(categoryId) || 0) + 1
    );
    if (row.is_available) {
      availableItems += 1;
    } else {
      unavailableItems += 1;
    }
    return mapMenuItemRow(row, groupsByMenuItemId.get(id) || []);
  });

  const categories = categoryRows.map((row) => {
    const id = Number(row.id);
    return mapCategoryRow(row, itemCountByCategoryId.get(id) || 0);
  });

  const activeCategories = categories.filter((cat) => cat.isActive).length;

  return {
    summary: {
      totalCategories: categories.length,
      activeCategories,
      totalItems: menuItems.length,
      availableItems,
      unavailableItems,
    },
    categories,
    menuItems,
  };
}

async function createCategory({ name, sortOrder, isActive = true }) {
  const trimmedName = String(name || "").trim();
  if (!trimmedName) {
    throw createHttpError("กรุณาระบุชื่อหมวดหมู่", 400);
  }

  const duplicate = await adminMenuRepository.findCategoryByNameCaseInsensitive(trimmedName);
  if (duplicate) {
    throw createHttpError(`มีหมวดหมู่ชื่อ "${duplicate.name}" อยู่แล้ว`, 409);
  }

  const finalSortOrder =
    sortOrder === undefined || sortOrder === null
      ? await adminMenuRepository.getNextCategorySortOrder()
      : Number(sortOrder);

  const created = await adminMenuRepository.createCategory({
    name: trimmedName,
    sortOrder: finalSortOrder,
    isActive: Boolean(isActive),
  });

  return mapCategoryRow(created, 0);
}

async function updateCategory(categoryId, { name, sortOrder, isActive }) {
  const existing = await adminMenuRepository.findCategoryById(categoryId);
  if (!existing) {
    throw createHttpError("ไม่พบหมวดหมู่ที่ต้องการแก้ไข", 404);
  }

  const trimmedName = String(name ?? existing.name).trim();
  if (!trimmedName) {
    throw createHttpError("กรุณาระบุชื่อหมวดหมู่", 400);
  }

  const duplicate = await adminMenuRepository.findCategoryByNameCaseInsensitive(
    trimmedName,
    categoryId
  );
  if (duplicate) {
    throw createHttpError(`มีหมวดหมู่ชื่อ "${duplicate.name}" อยู่แล้ว`, 409);
  }

  const updated = await adminMenuRepository.updateCategory(categoryId, {
    name: trimmedName,
    sortOrder:
      sortOrder === undefined || sortOrder === null
        ? Number(existing.sort_order)
        : Number(sortOrder),
    isActive: isActive === undefined ? Boolean(existing.is_active) : Boolean(isActive),
  });

  const itemCount = await adminMenuRepository.countMenuItemsByCategoryId(categoryId);
  return mapCategoryRow(updated, itemCount);
}

async function deleteCategory(categoryId) {
  const existing = await adminMenuRepository.findCategoryById(categoryId);
  if (!existing) {
    throw createHttpError("ไม่พบหมวดหมู่ที่ต้องการลบ", 404);
  }

  const itemCount = await adminMenuRepository.countMenuItemsByCategoryId(categoryId);
  if (itemCount > 0) {
    throw createHttpError(
      `ไม่สามารถลบหมวดหมู่ "${existing.name}" ได้ เนื่องจากยังมีเมนูอาหาร ${itemCount} รายการอยู่ในหมวดนี้ กรุณาย้ายหรือลบเมนูออกก่อน`,
      409
    );
  }

  await adminMenuRepository.deleteCategory(categoryId);
  return { id: Number(categoryId) };
}

async function createMenuItem({
  categoryId,
  name,
  description = "",
  price,
  badge = "",
  isAvailable = true,
  sortOrder,
  imageDataUrl = null,
}) {
  const category = await adminMenuRepository.findCategoryById(categoryId);
  if (!category) {
    throw createHttpError("ไม่พบหมวดหมู่ที่เลือก กรุณาเลือกหมวดหมู่ใหม่", 404);
  }

  const trimmedName = String(name || "").trim();
  if (!trimmedName) {
    throw createHttpError("กรุณาระบุชื่อเมนูอาหาร", 400);
  }

  const numericPrice = Number(price);
  if (!Number.isFinite(numericPrice) || numericPrice < 0) {
    throw createHttpError("ราคาเมนูต้องเป็นตัวเลขตั้งแต่ 0 บาทขึ้นไป", 400);
  }

  const finalSortOrder =
    sortOrder === undefined || sortOrder === null
      ? await adminMenuRepository.getNextMenuItemSortOrder(categoryId)
      : Number(sortOrder);

  let savedImagePath = null;
  if (imageDataUrl) {
    savedImagePath = await storageService.saveMenuImage(imageDataUrl);
  }

  try {
    const created = await adminMenuRepository.createMenuItem({
      categoryId,
      name: trimmedName,
      description: String(description || "").trim() || null,
      price: numericPrice,
      imageUrl: savedImagePath,
      badge: String(badge || "").trim() || null,
      isAvailable: Boolean(isAvailable),
      sortOrder: finalSortOrder,
    });

    return mapMenuItemRow(created, []);
  } catch (err) {
    if (savedImagePath) {
      await storageService.deleteMenuImage(savedImagePath);
    }
    throw err;
  }
}

async function updateMenuItem(
  menuItemId,
  {
    categoryId,
    name,
    description,
    price,
    badge,
    isAvailable,
    sortOrder,
    imageDataUrl = null,
    removeImage = false,
  }
) {
  const existing = await adminMenuRepository.findMenuItemById(menuItemId);
  if (!existing) {
    throw createHttpError("ไม่พบเมนูอาหารที่ต้องการแก้ไข", 404);
  }

  const targetCategoryId =
    categoryId === undefined || categoryId === null
      ? Number(existing.category_id)
      : Number(categoryId);

  const category = await adminMenuRepository.findCategoryById(targetCategoryId);
  if (!category) {
    throw createHttpError("ไม่พบหมวดหมู่ที่เลือก กรุณาเลือกหมวดหมู่ใหม่", 404);
  }

  const trimmedName = String(name ?? existing.name).trim();
  if (!trimmedName) {
    throw createHttpError("กรุณาระบุชื่อเมนูอาหาร", 400);
  }

  const numericPrice =
    price === undefined || price === null ? Number(existing.price) : Number(price);
  if (!Number.isFinite(numericPrice) || numericPrice < 0) {
    throw createHttpError("ราคาเมนูต้องเป็นตัวเลขตั้งแต่ 0 บาทขึ้นไป", 400);
  }

  let savedNewImagePath = null;
  let nextImageUrl = existing.image_url || null;

  if (imageDataUrl) {
    savedNewImagePath = await storageService.saveMenuImage(imageDataUrl);
    nextImageUrl = savedNewImagePath;
  } else if (removeImage) {
    nextImageUrl = null;
  }

  try {
    const updated = await adminMenuRepository.updateMenuItem(menuItemId, {
      categoryId: targetCategoryId,
      name: trimmedName,
      description:
        description === undefined
          ? existing.description
          : String(description || "").trim() || null,
      price: numericPrice,
      imageUrl: nextImageUrl,
      badge:
        badge === undefined ? existing.badge : String(badge || "").trim() || null,
      isAvailable:
        isAvailable === undefined
          ? Boolean(existing.is_available)
          : Boolean(isAvailable),
      sortOrder:
        sortOrder === undefined || sortOrder === null
          ? Number(existing.sort_order)
          : Number(sortOrder),
    });

    if (
      existing.image_url &&
      existing.image_url !== nextImageUrl
    ) {
      await storageService.deleteMenuImage(existing.image_url);
    }

    return mapMenuItemRow(updated);
  } catch (err) {
    if (savedNewImagePath) {
      await storageService.deleteMenuImage(savedNewImagePath);
    }
    throw err;
  }
}

async function updateMenuItemAvailability(menuItemId, isAvailable) {
  const existing = await adminMenuRepository.findMenuItemById(menuItemId);
  if (!existing) {
    throw createHttpError("ไม่พบเมนูอาหารที่ต้องการเปลี่ยนสถานะ", 404);
  }

  const updated = await adminMenuRepository.updateMenuItemAvailability(
    menuItemId,
    Boolean(isAvailable)
  );
  return mapMenuItemRow(updated);
}

async function deleteMenuItem(menuItemId) {
  const deleted = await adminMenuRepository.deleteMenuItem(menuItemId);
  if (!deleted) {
    throw createHttpError("ไม่พบเมนูอาหารที่ต้องการลบ", 404);
  }

  if (deleted.image_url) {
    await storageService.deleteMenuImage(deleted.image_url);
  }

  return { id: Number(deleted.id) };
}

async function createOptionGroup(
  menuItemId,
  {
    name,
    isRequired = false,
    selectionType = "single",
    minSelections,
    maxSelections,
    sortOrder,
  }
) {
  const menuItem = await adminMenuRepository.findMenuItemById(menuItemId);
  if (!menuItem) {
    throw createHttpError("ไม่พบเมนูอาหารที่ต้องการเพิ่มกลุ่มตัวเลือก", 404);
  }

  const trimmedName = String(name || "").trim();
  if (!trimmedName) {
    throw createHttpError("กรุณาระบุชื่อกลุ่มตัวเลือกเสริม", 400);
  }

  const rules = normalizeOptionGroupRules({
    selectionType,
    isRequired,
    minSelections,
    maxSelections,
  });

  const finalSortOrder =
    sortOrder === undefined || sortOrder === null
      ? await adminMenuRepository.getNextOptionGroupSortOrder(menuItemId)
      : Number(sortOrder);

  const created = await adminMenuRepository.createOptionGroup({
    menuItemId,
    name: trimmedName,
    isRequired: rules.isRequired,
    selectionType: rules.selectionType,
    minSelections: rules.minSelections,
    maxSelections: rules.maxSelections,
    sortOrder: finalSortOrder,
  });

  return mapOptionGroupRow(created, []);
}

async function updateOptionGroup(
  groupId,
  { name, isRequired, selectionType, minSelections, maxSelections, sortOrder }
) {
  const existing = await adminMenuRepository.findOptionGroupById(groupId);
  if (!existing) {
    throw createHttpError("ไม่พบกลุ่มตัวเลือกที่ต้องการแก้ไข", 404);
  }

  const trimmedName = String(name ?? existing.name).trim();
  if (!trimmedName) {
    throw createHttpError("กรุณาระบุชื่อกลุ่มตัวเลือกเสริม", 400);
  }

  const rules = normalizeOptionGroupRules({
    selectionType: selectionType ?? existing.selection_type,
    isRequired: isRequired === undefined ? existing.is_required : isRequired,
    minSelections:
      minSelections === undefined ? existing.min_selections : minSelections,
    maxSelections:
      maxSelections === undefined ? existing.max_selections : maxSelections,
  });

  const updated = await adminMenuRepository.updateOptionGroup(groupId, {
    name: trimmedName,
    isRequired: rules.isRequired,
    selectionType: rules.selectionType,
    minSelections: rules.minSelections,
    maxSelections: rules.maxSelections,
    sortOrder:
      sortOrder === undefined || sortOrder === null
        ? Number(existing.sort_order)
        : Number(sortOrder),
  });

  return mapOptionGroupRow(updated);
}

async function deleteOptionGroup(groupId) {
  const deleted = await adminMenuRepository.deleteOptionGroup(groupId);
  if (!deleted) {
    throw createHttpError("ไม่พบกลุ่มตัวเลือกที่ต้องการลบ", 404);
  }
  return { id: Number(deleted.id) };
}

async function cloneOptionGroupsToMenuItem(menuItemId, sourceGroupIds) {
  const targetMenuItem = await adminMenuRepository.findMenuItemById(menuItemId);
  if (!targetMenuItem) {
    throw createHttpError("ไม่พบเมนูอาหารปลายทาง", 404);
  }

  const uniqueIds = [];
  const seen = new Set();
  for (const rawId of sourceGroupIds || []) {
    const id = Number(rawId);
    if (Number.isInteger(id) && id > 0 && !seen.has(id)) {
      seen.add(id);
      uniqueIds.push(id);
    }
  }

  if (!uniqueIds.length) {
    throw createHttpError("กรุณาเลือกกลุ่มตัวเลือกอย่างน้อย 1 กลุ่ม", 400);
  }

  const [sourceGroupRows, sourceOptionRows] = await Promise.all([
    adminMenuRepository.findOptionGroupsByIds(uniqueIds),
    adminMenuRepository.findOptionsByGroupIds(uniqueIds),
  ]);

  const groupById = new Map(
    sourceGroupRows.map((row) => [Number(row.id), row])
  );

  for (const id of uniqueIds) {
    if (!groupById.has(id)) {
      throw createHttpError(
        "ไม่พบกลุ่มตัวเลือกต้นทางบางรายการ กรุณารีเฟรชแล้วลองใหม่",
        404
      );
    }
  }

  const optionsByGroupId = new Map();
  for (const optRow of sourceOptionRows) {
    const gid = Number(optRow.group_id);
    if (!optionsByGroupId.has(gid)) {
      optionsByGroupId.set(gid, []);
    }
    optionsByGroupId.get(gid).push(optRow);
  }

  const groupsWithOptions = uniqueIds.map((id) => ({
    group: groupById.get(id),
    options: optionsByGroupId.get(id) || [],
  }));

  const cloned = await adminMenuRepository.cloneOptionGroupsTransaction({
    targetMenuItemId: menuItemId,
    groupsWithOptions,
  });

  return cloned.map(({ groupRow, optionRows }) =>
    mapOptionGroupRow(groupRow, optionRows.map(mapOptionRow))
  );
}

async function createOption(
  groupId,
  {
    name,
    extraPrice = 0,
    allowQuantity = false,
    unitLabel = "",
    isExclusive = false,
    isAvailable = true,
    sortOrder,
  }
) {
  const group = await adminMenuRepository.findOptionGroupById(groupId);
  if (!group) {
    throw createHttpError("ไม่พบกลุ่มตัวเลือกที่ต้องการเพิ่มรายการย่อย", 404);
  }

  const trimmedName = String(name || "").trim();
  if (!trimmedName) {
    throw createHttpError("กรุณาระบุชื่อตัวเลือกย่อย", 400);
  }

  const numericExtraPrice = Number(extraPrice);
  if (!Number.isFinite(numericExtraPrice) || numericExtraPrice < 0) {
    throw createHttpError("ราคาเพิ่มต้องเป็นตัวเลขตั้งแต่ 0 บาทขึ้นไป", 400);
  }

  const finalAllowQuantity = Boolean(allowQuantity);
  const finalUnitLabel = finalAllowQuantity
    ? String(unitLabel || "").trim() || null
    : null;

  const finalSortOrder =
    sortOrder === undefined || sortOrder === null
      ? await adminMenuRepository.getNextOptionSortOrder(groupId)
      : Number(sortOrder);

  const created = await adminMenuRepository.createOption({
    groupId,
    name: trimmedName,
    extraPrice: numericExtraPrice,
    allowQuantity: finalAllowQuantity,
    unitLabel: finalUnitLabel,
    isExclusive: Boolean(isExclusive),
    isAvailable: Boolean(isAvailable),
    sortOrder: finalSortOrder,
  });

  return mapOptionRow(created);
}

async function updateOption(
  optionId,
  { name, extraPrice, allowQuantity, unitLabel, isExclusive, isAvailable, sortOrder }
) {
  const existing = await adminMenuRepository.findOptionById(optionId);
  if (!existing) {
    throw createHttpError("ไม่พบตัวเลือกย่อยที่ต้องการแก้ไข", 404);
  }

  const trimmedName = String(name ?? existing.name).trim();
  if (!trimmedName) {
    throw createHttpError("กรุณาระบุชื่อตัวเลือกย่อย", 400);
  }

  const numericExtraPrice =
    extraPrice === undefined || extraPrice === null
      ? Number(existing.extra_price)
      : Number(extraPrice);
  if (!Number.isFinite(numericExtraPrice) || numericExtraPrice < 0) {
    throw createHttpError("ราคาเพิ่มต้องเป็นตัวเลขตั้งแต่ 0 บาทขึ้นไป", 400);
  }

  const finalAllowQuantity =
    allowQuantity === undefined
      ? Boolean(existing.allow_quantity)
      : Boolean(allowQuantity);
  const finalUnitLabel = finalAllowQuantity
    ? String(unitLabel ?? existing.unit_label ?? "").trim() || null
    : null;

  const updated = await adminMenuRepository.updateOption(optionId, {
    name: trimmedName,
    extraPrice: numericExtraPrice,
    allowQuantity: finalAllowQuantity,
    unitLabel: finalUnitLabel,
    isExclusive:
      isExclusive === undefined ? Boolean(existing.is_exclusive) : Boolean(isExclusive),
    isAvailable:
      isAvailable === undefined ? Boolean(existing.is_available) : Boolean(isAvailable),
    sortOrder:
      sortOrder === undefined || sortOrder === null
        ? Number(existing.sort_order)
        : Number(sortOrder),
  });

  return mapOptionRow(updated);
}

async function updateOptionAvailability(optionId, isAvailable) {
  const existing = await adminMenuRepository.findOptionById(optionId);
  if (!existing) {
    throw createHttpError("ไม่พบตัวเลือกย่อยที่ต้องการเปลี่ยนสถานะ", 404);
  }

  const updated = await adminMenuRepository.updateOptionAvailability(
    optionId,
    Boolean(isAvailable)
  );
  return mapOptionRow(updated);
}

async function deleteOption(optionId) {
  const deleted = await adminMenuRepository.deleteOption(optionId);
  if (!deleted) {
    throw createHttpError("ไม่พบตัวเลือกย่อยที่ต้องการลบ", 404);
  }
  return { id: Number(deleted.id) };
}

module.exports = {
  getMenuCatalog,
  createCategory: withMenuCacheInvalidation(createCategory),
  updateCategory: withMenuCacheInvalidation(updateCategory),
  deleteCategory: withMenuCacheInvalidation(deleteCategory),
  createMenuItem: withMenuCacheInvalidation(createMenuItem),
  updateMenuItem: withMenuCacheInvalidation(updateMenuItem),
  updateMenuItemAvailability: withMenuCacheInvalidation(updateMenuItemAvailability),
  deleteMenuItem: withMenuCacheInvalidation(deleteMenuItem),
  createOptionGroup: withMenuCacheInvalidation(createOptionGroup),
  updateOptionGroup: withMenuCacheInvalidation(updateOptionGroup),
  deleteOptionGroup: withMenuCacheInvalidation(deleteOptionGroup),
  cloneOptionGroupsToMenuItem: withMenuCacheInvalidation(cloneOptionGroupsToMenuItem),
  createOption: withMenuCacheInvalidation(createOption),
  updateOption: withMenuCacheInvalidation(updateOption),
  updateOptionAvailability: withMenuCacheInvalidation(updateOptionAvailability),
  deleteOption: withMenuCacheInvalidation(deleteOption),
};
