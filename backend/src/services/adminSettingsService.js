const adminSettingsRepository = require("../repositories/adminSettingsRepository");
const shopRepository = require("../repositories/shopRepository");
const shopService = require("./shopService");

function createHttpError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function mapShopSettings(row) {
  return {
    id: Number(row.id),
    shopName: row.shop_name,
    tagline: row.tagline || "",
    heroTitle: row.hero_title || "",
    isOpen: Boolean(row.is_open),
    bankName: row.bank_name || "",
    bankShortCode: row.bank_short_code || "",
    bankAccountNumber: row.bank_account_number || "",
    bankAccountName: row.bank_account_name || "",
    deliveryFee: Number(row.delivery_fee || 0),
    updatedAt: row.updated_at,
  };
}

function isValidBankAccountNumber(value) {
  const digits = String(value || "").replace(/[\s-]/g, "");
  return /^\d{9,15}$/.test(digits);
}

async function getAdminSettings() {
  const today = shopService.getTodayDateTH();
  const [row, activeQueueCount] = await Promise.all([
    adminSettingsRepository.findShopSettings(),
    shopRepository.countActiveQueueByDate(today),
  ]);

  if (!row) {
    throw createHttpError("ไม่พบข้อมูลการตั้งค่าร้านในระบบ", 404);
  }

  return {
    shop: mapShopSettings(row),
    activeQueueCount,
    orderDate: today,
  };
}

async function updateAdminSettings(input) {
  const shopName = String(input.shopName || "").trim();
  const tagline = String(input.tagline || "").trim();
  const heroTitle = String(input.heroTitle || "").trim();
  const bankName = String(input.bankName || "").trim();
  const bankShortCode = String(input.bankShortCode || "").trim().toUpperCase();
  const bankAccountNumber = String(input.bankAccountNumber || "").trim();
  const bankAccountName = String(input.bankAccountName || "").trim();

  if (!shopName) {
    throw createHttpError("กรุณากรอกชื่อร้านค้า", 400);
  }

  if (bankAccountNumber && !isValidBankAccountNumber(bankAccountNumber)) {
    throw createHttpError(
      "กรุณากรอกเลขที่บัญชีธนาคารให้ถูกต้อง (ตัวเลข 9–15 หลัก)",
      400
    );
  }

  const updatedRow = await adminSettingsRepository.updateShopSettings({
    shopName,
    tagline,
    heroTitle,
    bankName,
    bankShortCode,
    bankAccountNumber,
    bankAccountName,
  });

  if (!updatedRow) {
    throw createHttpError("ไม่พบข้อมูลการตั้งค่าร้านในระบบ", 404);
  }

  return mapShopSettings(updatedRow);
}

async function toggleShopOpenStatus(isOpen) {
  const updatedRow = await adminSettingsRepository.updateShopOpenStatus(
    Boolean(isOpen)
  );

  if (!updatedRow) {
    throw createHttpError("ไม่พบข้อมูลการตั้งค่าร้านในระบบ", 404);
  }

  return mapShopSettings(updatedRow);
}

module.exports = {
  getAdminSettings,
  updateAdminSettings,
  toggleShopOpenStatus,
};
