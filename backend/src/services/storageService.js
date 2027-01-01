const crypto = require("crypto");
const fs = require("fs/promises");
const path = require("path");

const UPLOADS_ROOT = path.join(__dirname, "..", "..", "uploads");
const SLIPS_DIR = path.join(UPLOADS_ROOT, "slips");
const MENU_DIR = path.join(UPLOADS_ROOT, "menu");
const ANNOUNCEMENTS_DIR = path.join(UPLOADS_ROOT, "announcements");
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

const MIME_TO_EXT = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function createHttpError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

/**
 * Local dev storage implementation.
 * In Phase 5 (Production), swap only this module to upload to Cloudflare R2.
 */
async function saveBase64Image({ dataUrl, targetDir, publicPrefix, label }) {
  if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/")) {
    throw createHttpError(`กรุณาแนบไฟล์รูปภาพ${label}ที่ถูกต้อง (JPG, PNG, WEBP)`, 400);
  }

  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
  if (!match) {
    throw createHttpError(`รูปแบบไฟล์รูป${label}ไม่ถูกต้อง`, 400);
  }

  const mimeType = match[1].toLowerCase();
  const ext = MIME_TO_EXT[mimeType];
  if (!ext) {
    throw createHttpError("รองรับเฉพาะไฟล์รูปภาพ JPG, PNG หรือ WEBP เท่านั้น", 400);
  }

  const base64Payload = match[2].replace(/\s+/g, "");
  const buffer = Buffer.from(base64Payload, "base64");

  if (!buffer.length) {
    throw createHttpError(`ไฟล์รูป${label}ว่างเปล่า กรุณาอัปโหลดใหม่`, 400);
  }

  if (buffer.length > MAX_IMAGE_BYTES) {
    throw createHttpError(`ขนาดไฟล์รูป${label}ต้องไม่เกิน 5 MB`, 400);
  }

  await fs.mkdir(targetDir, { recursive: true });
  const filename = `${crypto.randomUUID()}.${ext}`;
  const fullPath = path.join(targetDir, filename);
  await fs.writeFile(fullPath, buffer);

  return `${publicPrefix}${filename}`;
}

async function deleteLocalImage({ publicPath, targetDir, publicPrefix }) {
  if (typeof publicPath !== "string" || !publicPath.startsWith(publicPrefix)) {
    return;
  }

  const filename = path.basename(publicPath);
  const fullPath = path.join(targetDir, filename);
  try {
    await fs.unlink(fullPath);
  } catch {
    // Best-effort cleanup; ignore missing file
  }
}

async function saveSlipImage(dataUrl) {
  return saveBase64Image({
    dataUrl,
    targetDir: SLIPS_DIR,
    publicPrefix: "/uploads/slips/",
    label: "สลิป",
  });
}

async function deleteSlipImage(publicPath) {
  return deleteLocalImage({
    publicPath,
    targetDir: SLIPS_DIR,
    publicPrefix: "/uploads/slips/",
  });
}

async function saveMenuImage(dataUrl) {
  return saveBase64Image({
    dataUrl,
    targetDir: MENU_DIR,
    publicPrefix: "/uploads/menu/",
    label: "เมนู",
  });
}

async function deleteMenuImage(publicPath) {
  return deleteLocalImage({
    publicPath,
    targetDir: MENU_DIR,
    publicPrefix: "/uploads/menu/",
  });
}

async function saveAnnouncementImage(dataUrl) {
  return saveBase64Image({
    dataUrl,
    targetDir: ANNOUNCEMENTS_DIR,
    publicPrefix: "/uploads/announcements/",
    label: "ประกาศ",
  });
}

module.exports = {
  UPLOADS_ROOT,
  saveSlipImage,
  deleteSlipImage,
  saveMenuImage,
  deleteMenuImage,
  saveAnnouncementImage,
};
