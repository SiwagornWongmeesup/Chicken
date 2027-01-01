import DOMPurify from "dompurify";
import { API_BASE_URL, apiRequest, resolveAssetUrl } from "./apiClient";

const ALLOWED_HTML_TAGS = [
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "h2",
  "h3",
  "ul",
  "ol",
  "li",
  "blockquote",
  "span",
  "img",
  "hr",
];

const ALLOWED_HTML_ATTR = ["src", "alt", "style", "class"];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function escapePlainTextToHtml(text) {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return `<p>${escaped.replace(/\r?\n/g, "<br />")}</p>`;
}

/**
 * Converts relative `/uploads/...` image src attributes to full backend URLs
 * so images render inside the editor and storefront modal across different dev ports.
 */
export function resolveAnnouncementHtmlAssets(html) {
  if (!html || typeof html !== "string") return "";
  return html.replace(
    /(<img\b[^>]*\bsrc\s*=\s*)(["'])(\/uploads\/[^"']+)\2/gi,
    (_, prefix, quote, uploadPath) =>
      `${prefix}${quote}${resolveAssetUrl(uploadPath)}${quote}`
  );
}

/**
 * Normalizes `${API_BASE_URL}/uploads/...` back to relative `/uploads/...`
 * before saving to DB so stored HTML stays environment-independent.
 */
export function normalizeAnnouncementHtmlForSave(html) {
  if (!html || typeof html !== "string") return "";
  const apiPrefixPattern = new RegExp(
    `(<img\\b[^>]*\\bsrc\\s*=\\s*)(["'])${escapeRegex(API_BASE_URL)}(\\/uploads\\/[^"']+)\\2`,
    "gi"
  );
  return html.replace(
    apiPrefixPattern,
    (_, prefix, quote, uploadPath) => `${prefix}${quote}${uploadPath}${quote}`
  );
}

export function hasAnnouncementContent(html) {
  if (!html || typeof html !== "string") return false;
  if (/<img\b[^>]*\bsrc\s*=/i.test(html)) return true;
  const textOnly = html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .trim();
  return textOnly.length > 0;
}

/**
 * Client-side DOMPurify sanitization (second layer after backend sanitizer)
 * before rendering announcement HTML in preview or customer modal.
 */
export function sanitizeAnnouncementHtmlForRender(rawHtml) {
  if (!rawHtml || typeof rawHtml !== "string") return "";
  const trimmed = rawHtml.trim();
  if (!trimmed) return "";

  const normalizedInput = /<[a-z][\s\S]*>/i.test(trimmed)
    ? trimmed
    : escapePlainTextToHtml(trimmed);

  const resolvedInput = resolveAnnouncementHtmlAssets(normalizedInput);

  if (typeof window === "undefined" || typeof DOMPurify?.sanitize !== "function") {
    return "";
  }

  const sanitized = DOMPurify.sanitize(resolvedInput, {
    ALLOWED_TAGS: ALLOWED_HTML_TAGS,
    ALLOWED_ATTR: ALLOWED_HTML_ATTR,
    ALLOW_DATA_ATTR: false,
  });

  // Ensure <img> src only permits safe http/https or relative /uploads/ paths
  return sanitized.replace(
    /<img\b[^>]*>/gi,
    (imgTag) => {
      const srcMatch = imgTag.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      const src = (srcMatch?.[1] || srcMatch?.[2] || "").trim();
      const isAllowedSrc =
        src.startsWith("/uploads/") ||
        src.startsWith("http://") ||
        src.startsWith("https://");
      return isAllowedSrc ? imgTag : "";
    }
  );
}

export async function fetchAdminAlertSettings() {
  const data = await apiRequest("/api/admin352/alerts", {
    method: "GET",
    credentials: "include",
  });

  return (
    data.announcement || {
      enabled: false,
      title: "",
      message: "",
      version: 1,
      updatedAt: null,
    }
  );
}

export async function updateAdminAlertSettings({
  enabled,
  title,
  message,
  forceReshow = false,
}) {
  const normalizedMessage = normalizeAnnouncementHtmlForSave(message || "");

  const data = await apiRequest("/api/admin352/alerts", {
    method: "PATCH",
    credentials: "include",
    body: JSON.stringify({
      enabled: Boolean(enabled),
      title: title || "",
      message: normalizedMessage,
      forceReshow: Boolean(forceReshow),
    }),
  });

  return data.announcement;
}

export async function uploadAdminAlertImage(imageDataUrl) {
  const data = await apiRequest("/api/admin352/alerts/upload-image", {
    method: "POST",
    credentials: "include",
    body: JSON.stringify({ imageDataUrl }),
  });

  return {
    imageUrl: data.imageUrl,
    resolvedUrl: resolveAssetUrl(data.imageUrl),
  };
}
