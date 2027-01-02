const crypto = require("crypto");
const fs = require("fs/promises");
const path = require("path");

const UPLOADS_ROOT = path.join(__dirname, "..", "..", "uploads");
const SLIPS_DIR = path.join(UPLOADS_ROOT, "slips");
const MENU_DIR = path.join(UPLOADS_ROOT, "menu");
const ANNOUNCEMENTS_DIR = path.join(UPLOADS_ROOT, "announcements");
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const STORAGE_REQUEST_TIMEOUT_MS = 12_000;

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

function stripWrappingQuotes(value) {
  return String(value || "")
    .trim()
    .replace(/^['"]+|['"]+$/g, "");
}

function getSupabaseStorageConfig() {
  const url = stripWrappingQuotes(process.env.SUPABASE_URL)
    .replace(/\/rest\/v1\/?$/i, "")
    .replace(/\/+$/, "");
  const serviceRoleKey = stripWrappingQuotes(
    process.env.SUPABASE_SERVICE_ROLE_KEY
  );
  const bucket =
    stripWrappingQuotes(process.env.SUPABASE_STORAGE_BUCKET) ||
    "luckyahome-uploads";

  if (!url || !serviceRoleKey) {
    return null;
  }

  return { url, serviceRoleKey, bucket };
}

function buildSupabaseAuthHeaders(apiKey) {
  const headers = { apikey: apiKey };
  // Legacy service_role JWTs expect Authorization: Bearer; new sb_secret_ keys must only use apikey
  if (!apiKey.startsWith("sb_secret_")) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  return headers;
}

function parseBase64Image(dataUrl, label) {
  if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/")) {
    throw createHttpError(
      `กรุณาแนบไฟล์รูปภาพ${label}ที่ถูกต้อง (JPG, PNG, WEBP)`,
      400
    );
  }

  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(
    dataUrl
  );
  if (!match) {
    throw createHttpError(`รูปแบบไฟล์รูป${label}ไม่ถูกต้อง`, 400);
  }

  const mimeType = match[1].toLowerCase();
  const ext = MIME_TO_EXT[mimeType];
  if (!ext) {
    throw createHttpError(
      "รองรับเฉพาะไฟล์รูปภาพ JPG, PNG หรือ WEBP เท่านั้น",
      400
    );
  }

  const base64Payload = match[2].replace(/\s+/g, "");
  const buffer = Buffer.from(base64Payload, "base64");

  if (!buffer.length) {
    throw createHttpError(`ไฟล์รูป${label}ว่างเปล่า กรุณาอัปโหลดใหม่`, 400);
  }

  if (buffer.length > MAX_IMAGE_BYTES) {
    throw createHttpError(`ขนาดไฟล์รูป${label}ต้องไม่เกิน 5 MB`, 400);
  }

  return {
    buffer,
    mimeType: mimeType === "image/jpg" ? "image/jpeg" : mimeType,
    ext,
  };
}

async function uploadToSupabaseStorage({
  config,
  objectPath,
  buffer,
  mimeType,
  label,
}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), STORAGE_REQUEST_TIMEOUT_MS);

  try {
    const uploadUrl = `${config.url}/storage/v1/object/${encodeURIComponent(config.bucket)}/${objectPath}`;
    const response = await fetch(uploadUrl, {
      method: "POST",
      headers: {
        ...buildSupabaseAuthHeaders(config.serviceRoleKey),
        "Content-Type": mimeType,
        "x-upsert": "true",
        "cache-control": "31536000",
      },
      body: buffer,
      signal: controller.signal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      console.error(
        `[Supabase Storage] Upload failed (HTTP ${response.status}, keyPrefix=${config.serviceRoleKey.slice(0, 10)}): ${errText.slice(0, 300)}`
      );
      throw createHttpError(
        `ไม่สามารถอัปโหลดรูป${label}ไปยังเซิร์ฟเวอร์เก็บรูปได้ กรุณาลองใหม่`,
        502
      );
    }

    return `${config.url}/storage/v1/object/public/${encodeURIComponent(config.bucket)}/${objectPath}`;
  } catch (err) {
    if (err?.statusCode) throw err;
    console.error("[Supabase Storage] Upload error:", err?.message || err);
    throw createHttpError(
      `ไม่สามารถอัปโหลดรูป${label}ได้ กรุณาลองใหม่อีกครั้ง`,
      502
    );
  } finally {
    clearTimeout(timeout);
  }
}

async function deleteFromSupabaseStorage({ config, publicPath, folder }) {
  const publicPrefix = `${config.url}/storage/v1/object/public/${encodeURIComponent(config.bucket)}/${folder}/`;
  if (typeof publicPath !== "string" || !publicPath.startsWith(publicPrefix)) {
    return;
  }

  const filename = path.basename(publicPath);
  const objectPath = `${folder}/${filename}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    await fetch(
      `${config.url}/storage/v1/object/${encodeURIComponent(config.bucket)}/${objectPath}`,
      {
        method: "DELETE",
        headers: buildSupabaseAuthHeaders(config.serviceRoleKey),
        signal: controller.signal,
      }
    );
  } catch {
    // Best-effort cleanup
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Dual-mode image storage:
 * - Production / Cloud: uploads to Supabase Storage when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set.
 * - Local Dev: saves to backend/uploads/ on disk when Supabase Storage env vars are absent.
 */
async function saveBase64Image({
  dataUrl,
  folder,
  targetDir,
  publicPrefix,
  label,
}) {
  const { buffer, mimeType, ext } = parseBase64Image(dataUrl, label);
  const filename = `${crypto.randomUUID()}.${ext}`;

  const supabaseConfig = getSupabaseStorageConfig();
  if (supabaseConfig) {
    return uploadToSupabaseStorage({
      config: supabaseConfig,
      objectPath: `${folder}/${filename}`,
      buffer,
      mimeType,
      label,
    });
  }

  if (process.env.VERCEL) {
    throw createHttpError(
      "ยังไม่ได้ตั้งค่า SUPABASE_URL และ SUPABASE_SERVICE_ROLE_KEY สำหรับเก็บรูปภาพบน Cloud",
      503
    );
  }

  await fs.mkdir(targetDir, { recursive: true });
  const fullPath = path.join(targetDir, filename);
  await fs.writeFile(fullPath, buffer);

  return `${publicPrefix}${filename}`;
}

async function deleteStoredImage({
  publicPath,
  folder,
  targetDir,
  publicPrefix,
}) {
  if (typeof publicPath !== "string" || !publicPath) return;

  const supabaseConfig = getSupabaseStorageConfig();
  if (supabaseConfig && publicPath.startsWith("https://")) {
    await deleteFromSupabaseStorage({
      config: supabaseConfig,
      publicPath,
      folder,
    });
    return;
  }

  if (!publicPath.startsWith(publicPrefix)) {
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
    folder: "slips",
    targetDir: SLIPS_DIR,
    publicPrefix: "/uploads/slips/",
    label: "สลิป",
  });
}

async function deleteSlipImage(publicPath) {
  return deleteStoredImage({
    publicPath,
    folder: "slips",
    targetDir: SLIPS_DIR,
    publicPrefix: "/uploads/slips/",
  });
}

async function saveMenuImage(dataUrl) {
  return saveBase64Image({
    dataUrl,
    folder: "menu",
    targetDir: MENU_DIR,
    publicPrefix: "/uploads/menu/",
    label: "เมนู",
  });
}

async function deleteMenuImage(publicPath) {
  return deleteStoredImage({
    publicPath,
    folder: "menu",
    targetDir: MENU_DIR,
    publicPrefix: "/uploads/menu/",
  });
}

async function saveAnnouncementImage(dataUrl) {
  return saveBase64Image({
    dataUrl,
    folder: "announcements",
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
