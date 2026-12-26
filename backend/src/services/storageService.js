const crypto = require("crypto");
const fs = require("fs/promises");
const path = require("path");

const UPLOADS_ROOT = path.join(__dirname, "..", "..", "uploads");
const SLIPS_DIR = path.join(UPLOADS_ROOT, "slips");
const MAX_SLIP_BYTES = 5 * 1024 * 1024; // 5 MB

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
async function saveSlipImage(dataUrl) {
  if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/")) {
    throw createHttpError("กรุณาแนบไฟล์รูปภาพสลิปที่ถูกต้อง (JPG, PNG, WEBP)", 400);
  }

  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
  if (!match) {
    throw createHttpError("รูปแบบไฟล์รูปสลิปไม่ถูกต้อง", 400);
  }

  const mimeType = match[1].toLowerCase();
  const ext = MIME_TO_EXT[mimeType];
  if (!ext) {
    throw createHttpError("รองรับเฉพาะไฟล์รูปภาพ JPG, PNG หรือ WEBP เท่านั้น", 400);
  }

  const base64Payload = match[2].replace(/\s+/g, "");
  const buffer = Buffer.from(base64Payload, "base64");

  if (!buffer.length) {
    throw createHttpError("ไฟล์รูปสลิปว่างเปล่า กรุณาอัปโหลดใหม่", 400);
  }

  if (buffer.length > MAX_SLIP_BYTES) {
    throw createHttpError("ขนาดไฟล์สลิปต้องไม่เกิน 5 MB", 400);
  }

  await fs.mkdir(SLIPS_DIR, { recursive: true });
  const filename = `${crypto.randomUUID()}.${ext}`;
  const fullPath = path.join(SLIPS_DIR, filename);
  await fs.writeFile(fullPath, buffer);

  return `/uploads/slips/${filename}`;
}

async function deleteSlipImage(publicPath) {
  if (typeof publicPath !== "string" || !publicPath.startsWith("/uploads/slips/")) {
    return;
  }

  const filename = path.basename(publicPath);
  const fullPath = path.join(SLIPS_DIR, filename);
  try {
    await fs.unlink(fullPath);
  } catch {
    // Best-effort cleanup; ignore missing file
  }
}

module.exports = {
  UPLOADS_ROOT,
  saveSlipImage,
  deleteSlipImage,
};
