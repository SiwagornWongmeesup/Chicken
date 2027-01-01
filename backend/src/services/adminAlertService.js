const adminAlertRepository = require("../repositories/adminAlertRepository");
const storageService = require("./storageService");

function createHttpError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

/**
 * Server-side defense-in-depth sanitizer for rich-text announcement HTML.
 * Strips dangerous tags, inline event handlers, and non-HTTP/non-upload protocols.
 * Frontend also sanitizes with DOMPurify before rendering.
 */
function sanitizeAnnouncementHtml(rawHtml) {
  if (!rawHtml || typeof rawHtml !== "string") return "";

  let cleaned = rawHtml.trim();

  // Remove dangerous block tags and their inner content
  cleaned = cleaned.replace(
    /<\s*(script|style|iframe|object|embed|svg|form|input|button|textarea|select|meta|link|base)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi,
    ""
  );
  // Remove self-closing dangerous tags
  cleaned = cleaned.replace(
    /<\s*(script|style|iframe|object|embed|svg|form|input|button|textarea|select|meta|link|base)\b[^>]*\/?>/gi,
    ""
  );
  // Remove inline event handlers (e.g. onclick=..., onerror=...)
  cleaned = cleaned.replace(
    /\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
    ""
  );
  // Neutralize dangerous URL protocols in src/href attributes
  cleaned = cleaned.replace(
    /\b(href|src)\s*=\s*(?:"\s*(?:javascript|vbscript|data):[^"]*"|'\s*(?:javascript|vbscript|data):[^']*')/gi,
    ""
  );

  return cleaned.trim();
}

function hasMeaningfulAnnouncementContent(html) {
  if (!html) return false;
  if (/<img\b[^>]*src\s*=/i.test(html)) return true;
  const textOnly = html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .trim();
  return textOnly.length > 0;
}

function mapAnnouncement(row) {
  return {
    enabled: Boolean(row.announcement_enabled),
    title: row.announcement_title || "",
    message: row.announcement_message || "",
    version: Number(row.announcement_version) || 1,
    updatedAt: row.announcement_updated_at || null,
  };
}

async function getAlertSettings() {
  const row = await adminAlertRepository.findShopAnnouncement();
  if (!row) {
    throw createHttpError("ไม่พบข้อมูลการตั้งค่าร้านในระบบ", 404);
  }
  return mapAnnouncement(row);
}

async function updateAlertSettings(input) {
  const current = await adminAlertRepository.findShopAnnouncement();
  if (!current) {
    throw createHttpError("ไม่พบข้อมูลการตั้งค่าร้านในระบบ", 404);
  }

  const enabled = Boolean(input.enabled);
  const title = String(input.title || "").trim();
  const message = sanitizeAnnouncementHtml(String(input.message || ""));
  const forceReshow = Boolean(input.forceReshow);

  if (enabled && !hasMeaningfulAnnouncementContent(message)) {
    throw createHttpError(
      "กรุณากรอกข้อความหรือแทรกรูปภาพประกาศก่อนเปิดใช้งานป๊อปอัปแจ้งเตือนลูกค้า",
      400
    );
  }

  const currentTitle = String(current.announcement_title || "").trim();
  const currentMessage = String(current.announcement_message || "").trim();
  const contentChanged = title !== currentTitle || message !== currentMessage;
  const reEnabled = !current.announcement_enabled && enabled;

  const bumpVersion = Boolean(forceReshow || contentChanged || reEnabled);

  const updatedRow = await adminAlertRepository.updateShopAnnouncement({
    enabled,
    title: title || (enabled ? "ประกาศจากทางร้าน" : ""),
    message,
    bumpVersion,
  });

  return mapAnnouncement(updatedRow);
}

async function uploadAnnouncementImage(imageDataUrl) {
  const imageUrl = await storageService.saveAnnouncementImage(imageDataUrl);
  return { imageUrl };
}

module.exports = {
  getAlertSettings,
  updateAlertSettings,
  uploadAnnouncementImage,
};
