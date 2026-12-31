const { z } = require("zod");
const adminMenuService = require("../services/adminMenuService");

const positiveIntIdSchema = z.coerce
  .number()
  .int("รหัสรายการไม่ถูกต้อง")
  .positive("รหัสรายการไม่ถูกต้อง");

const createCategorySchema = z.object({
  name: z
    .string({ error: "กรุณาระบุชื่อหมวดหมู่" })
    .trim()
    .min(1, "กรุณาระบุชื่อหมวดหมู่")
    .max(100, "ชื่อหมวดหมู่ต้องไม่เกิน 100 ตัวอักษร"),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional(),
  isActive: z.boolean().optional().default(true),
});

const updateCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "กรุณาระบุชื่อหมวดหมู่")
    .max(100, "ชื่อหมวดหมู่ต้องไม่เกิน 100 ตัวอักษร")
    .optional(),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional(),
  isActive: z.boolean().optional(),
});

const createMenuItemSchema = z.object({
  categoryId: positiveIntIdSchema,
  name: z
    .string({ error: "กรุณาระบุชื่อเมนูอาหาร" })
    .trim()
    .min(1, "กรุณาระบุชื่อเมนูอาหาร")
    .max(150, "ชื่อเมนูต้องไม่เกิน 150 ตัวอักษร"),
  description: z
    .string()
    .max(1000, "คำอธิบายเมนูต้องไม่เกิน 1,000 ตัวอักษร")
    .optional()
    .default(""),
  price: z.coerce
    .number({ error: "กรุณาระบุราคาเมนู" })
    .min(0, "ราคาเมนูต้องไม่น้อยกว่า 0 บาท")
    .max(100000, "ราคาเมนูสูงเกินกำหนด"),
  badge: z
    .string()
    .max(50, "ข้อความป้ายกำกับต้องไม่เกิน 50 ตัวอักษร")
    .optional()
    .default(""),
  isAvailable: z.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional(),
  imageDataUrl: z.string().nullable().optional(),
});

const updateMenuItemSchema = z.object({
  categoryId: positiveIntIdSchema.optional(),
  name: z
    .string()
    .trim()
    .min(1, "กรุณาระบุชื่อเมนูอาหาร")
    .max(150, "ชื่อเมนูต้องไม่เกิน 150 ตัวอักษร")
    .optional(),
  description: z
    .string()
    .max(1000, "คำอธิบายเมนูต้องไม่เกิน 1,000 ตัวอักษร")
    .optional(),
  price: z.coerce
    .number()
    .min(0, "ราคาเมนูต้องไม่น้อยกว่า 0 บาท")
    .max(100000, "ราคาเมนูสูงเกินกำหนด")
    .optional(),
  badge: z.string().max(50, "ข้อความป้ายกำกับต้องไม่เกิน 50 ตัวอักษร").optional(),
  isAvailable: z.boolean().optional(),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional(),
  imageDataUrl: z.string().nullable().optional(),
  removeImage: z.boolean().optional().default(false),
});

const updateAvailabilitySchema = z.object({
  isAvailable: z.boolean({ error: "กรุณาระบุสถานะพร้อมขายให้ถูกต้อง" }),
});

const createOptionGroupSchema = z.object({
  name: z
    .string({ error: "กรุณาระบุชื่อกลุ่มตัวเลือกเสริม" })
    .trim()
    .min(1, "กรุณาระบุชื่อกลุ่มตัวเลือกเสริม")
    .max(120, "ชื่อกลุ่มตัวเลือกต้องไม่เกิน 120 ตัวอักษร"),
  isRequired: z.boolean().optional().default(false),
  selectionType: z.enum(["single", "multiple"]).optional().default("single"),
  minSelections: z.coerce.number().int().min(0).max(99).optional(),
  maxSelections: z.union([z.coerce.number().int().min(1).max(99), z.null()]).optional(),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional(),
});

const updateOptionGroupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "กรุณาระบุชื่อกลุ่มตัวเลือกเสริม")
    .max(120, "ชื่อกลุ่มตัวเลือกต้องไม่เกิน 120 ตัวอักษร")
    .optional(),
  isRequired: z.boolean().optional(),
  selectionType: z.enum(["single", "multiple"]).optional(),
  minSelections: z.coerce.number().int().min(0).max(99).optional(),
  maxSelections: z.union([z.coerce.number().int().min(1).max(99), z.null()]).optional(),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional(),
});

const cloneOptionGroupsSchema = z.object({
  sourceGroupIds: z
    .array(positiveIntIdSchema, { error: "กรุณาเลือกกลุ่มตัวเลือกอย่างน้อย 1 กลุ่ม" })
    .min(1, "กรุณาเลือกกลุ่มตัวเลือกอย่างน้อย 1 กลุ่ม")
    .max(20, "สามารถนำเข้าได้ครั้งละไม่เกิน 20 กลุ่ม"),
});

const createOptionSchema = z.object({
  name: z
    .string({ error: "กรุณาระบุชื่อตัวเลือกย่อย" })
    .trim()
    .min(1, "กรุณาระบุชื่อตัวเลือกย่อย")
    .max(120, "ชื่อตัวเลือกย่อยต้องไม่เกิน 120 ตัวอักษร"),
  extraPrice: z.coerce
    .number()
    .min(0, "ราคาเพิ่มต้องไม่น้อยกว่า 0 บาท")
    .max(100000, "ราคาเพิ่มสูงเกินกำหนด")
    .optional()
    .default(0),
  allowQuantity: z.boolean().optional().default(false),
  unitLabel: z
    .string()
    .max(30, "ชื่อหน่วยต้องไม่เกิน 30 ตัวอักษร")
    .optional()
    .default(""),
  isExclusive: z.boolean().optional().default(false),
  isAvailable: z.boolean().optional().default(true),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional(),
});

const updateOptionSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "กรุณาระบุชื่อตัวเลือกย่อย")
    .max(120, "ชื่อตัวเลือกย่อยต้องไม่เกิน 120 ตัวอักษร")
    .optional(),
  extraPrice: z.coerce
    .number()
    .min(0, "ราคาเพิ่มต้องไม่น้อยกว่า 0 บาท")
    .max(100000, "ราคาเพิ่มสูงเกินกำหนด")
    .optional(),
  allowQuantity: z.boolean().optional(),
  unitLabel: z.string().max(30, "ชื่อหน่วยต้องไม่เกิน 30 ตัวอักษร").optional(),
  isExclusive: z.boolean().optional(),
  isAvailable: z.boolean().optional(),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional(),
});

function formatZodError(error) {
  const firstIssue = error.issues?.[0];
  return firstIssue?.message || "ข้อมูลที่ส่งมาไม่ถูกต้อง";
}

function parseIdOrRespond(rawId, res) {
  const parsed = positiveIntIdSchema.safeParse(rawId);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: formatZodError(parsed.error) });
    return null;
  }
  return parsed.data;
}

function parseBodyOrRespond(schema, body, res) {
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: formatZodError(parsed.error) });
    return null;
  }
  return parsed.data;
}

async function getCatalog(_req, res, next) {
  try {
    const catalog = await adminMenuService.getMenuCatalog();
    return res.json({ ok: true, ...catalog });
  } catch (err) {
    return next(err);
  }
}

async function createCategory(req, res, next) {
  try {
    const data = parseBodyOrRespond(createCategorySchema, req.body, res);
    if (!data) return undefined;

    const category = await adminMenuService.createCategory(data);
    return res.status(201).json({ ok: true, category });
  } catch (err) {
    return next(err);
  }
}

async function updateCategory(req, res, next) {
  try {
    const id = parseIdOrRespond(req.params.id, res);
    if (!id) return undefined;

    const data = parseBodyOrRespond(updateCategorySchema, req.body, res);
    if (!data) return undefined;

    const category = await adminMenuService.updateCategory(id, data);
    return res.json({ ok: true, category });
  } catch (err) {
    return next(err);
  }
}

async function deleteCategory(req, res, next) {
  try {
    const id = parseIdOrRespond(req.params.id, res);
    if (!id) return undefined;

    const result = await adminMenuService.deleteCategory(id);
    return res.json({ ok: true, ...result });
  } catch (err) {
    return next(err);
  }
}

async function createMenuItem(req, res, next) {
  try {
    const data = parseBodyOrRespond(createMenuItemSchema, req.body, res);
    if (!data) return undefined;

    const item = await adminMenuService.createMenuItem(data);
    return res.status(201).json({ ok: true, item });
  } catch (err) {
    return next(err);
  }
}

async function updateMenuItem(req, res, next) {
  try {
    const id = parseIdOrRespond(req.params.id, res);
    if (!id) return undefined;

    const data = parseBodyOrRespond(updateMenuItemSchema, req.body, res);
    if (!data) return undefined;

    const item = await adminMenuService.updateMenuItem(id, data);
    return res.json({ ok: true, item });
  } catch (err) {
    return next(err);
  }
}

async function updateMenuItemAvailability(req, res, next) {
  try {
    const id = parseIdOrRespond(req.params.id, res);
    if (!id) return undefined;

    const data = parseBodyOrRespond(updateAvailabilitySchema, req.body, res);
    if (!data) return undefined;

    const item = await adminMenuService.updateMenuItemAvailability(
      id,
      data.isAvailable
    );
    return res.json({ ok: true, item });
  } catch (err) {
    return next(err);
  }
}

async function deleteMenuItem(req, res, next) {
  try {
    const id = parseIdOrRespond(req.params.id, res);
    if (!id) return undefined;

    const result = await adminMenuService.deleteMenuItem(id);
    return res.json({ ok: true, ...result });
  } catch (err) {
    return next(err);
  }
}

async function createOptionGroup(req, res, next) {
  try {
    const menuItemId = parseIdOrRespond(req.params.menuItemId, res);
    if (!menuItemId) return undefined;

    const data = parseBodyOrRespond(createOptionGroupSchema, req.body, res);
    if (!data) return undefined;

    const optionGroup = await adminMenuService.createOptionGroup(menuItemId, data);
    return res.status(201).json({ ok: true, optionGroup });
  } catch (err) {
    return next(err);
  }
}

async function updateOptionGroup(req, res, next) {
  try {
    const id = parseIdOrRespond(req.params.id, res);
    if (!id) return undefined;

    const data = parseBodyOrRespond(updateOptionGroupSchema, req.body, res);
    if (!data) return undefined;

    const optionGroup = await adminMenuService.updateOptionGroup(id, data);
    return res.json({ ok: true, optionGroup });
  } catch (err) {
    return next(err);
  }
}

async function deleteOptionGroup(req, res, next) {
  try {
    const id = parseIdOrRespond(req.params.id, res);
    if (!id) return undefined;

    const result = await adminMenuService.deleteOptionGroup(id);
    return res.json({ ok: true, ...result });
  } catch (err) {
    return next(err);
  }
}

async function cloneOptionGroups(req, res, next) {
  try {
    const menuItemId = parseIdOrRespond(req.params.menuItemId, res);
    if (!menuItemId) return undefined;

    const data = parseBodyOrRespond(cloneOptionGroupsSchema, req.body, res);
    if (!data) return undefined;

    const optionGroups = await adminMenuService.cloneOptionGroupsToMenuItem(
      menuItemId,
      data.sourceGroupIds
    );
    return res.status(201).json({ ok: true, optionGroups });
  } catch (err) {
    return next(err);
  }
}

async function createOption(req, res, next) {
  try {
    const groupId = parseIdOrRespond(req.params.groupId, res);
    if (!groupId) return undefined;

    const data = parseBodyOrRespond(createOptionSchema, req.body, res);
    if (!data) return undefined;

    const option = await adminMenuService.createOption(groupId, data);
    return res.status(201).json({ ok: true, option });
  } catch (err) {
    return next(err);
  }
}

async function updateOption(req, res, next) {
  try {
    const id = parseIdOrRespond(req.params.id, res);
    if (!id) return undefined;

    const data = parseBodyOrRespond(updateOptionSchema, req.body, res);
    if (!data) return undefined;

    const option = await adminMenuService.updateOption(id, data);
    return res.json({ ok: true, option });
  } catch (err) {
    return next(err);
  }
}

async function updateOptionAvailability(req, res, next) {
  try {
    const id = parseIdOrRespond(req.params.id, res);
    if (!id) return undefined;

    const data = parseBodyOrRespond(updateAvailabilitySchema, req.body, res);
    if (!data) return undefined;

    const option = await adminMenuService.updateOptionAvailability(
      id,
      data.isAvailable
    );
    return res.json({ ok: true, option });
  } catch (err) {
    return next(err);
  }
}

async function deleteOption(req, res, next) {
  try {
    const id = parseIdOrRespond(req.params.id, res);
    if (!id) return undefined;

    const result = await adminMenuService.deleteOption(id);
    return res.json({ ok: true, ...result });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getCatalog,
  createCategory,
  updateCategory,
  deleteCategory,
  createMenuItem,
  updateMenuItem,
  updateMenuItemAvailability,
  deleteMenuItem,
  createOptionGroup,
  updateOptionGroup,
  deleteOptionGroup,
  cloneOptionGroups,
  createOption,
  updateOption,
  updateOptionAvailability,
  deleteOption,
};
