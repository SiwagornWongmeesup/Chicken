const USE_SAME_ORIGIN_API =
  process.env.NEXT_PUBLIC_USE_SAME_ORIGIN_API === "true" ||
  (process.env.NODE_ENV === "production" && !process.env.NEXT_PUBLIC_API_URL);

const RAW_API_BASE_URL = USE_SAME_ORIGIN_API
  ? ""
  : process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export const API_BASE_URL = RAW_API_BASE_URL.replace(/\/+$/, "");

/**
 * Resolves backend-hosted upload paths (e.g. /uploads/slips/xxx.jpg) against API_BASE_URL,
 * while preserving full URLs (http/https/data/blob) and Next.js public assets (/images/...).
 */
export function resolveAssetUrl(url) {
  if (!url || typeof url !== "string") return url || "";
  if (
    url.startsWith("http://") ||
    url.startsWith("https://") ||
    url.startsWith("data:") ||
    url.startsWith("blob:")
  ) {
    return url;
  }
  if (url.startsWith("/uploads/")) {
    return `${API_BASE_URL}${url}`;
  }
  return url;
}

export async function apiRequest(path, options = {}) {
  const url = `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
  const headers = new Headers(options.headers || {});

  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }
  if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
      cache: options.cache ?? "no-store",
    });
  } catch {
    const err = new Error("ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ร้านได้ กรุณาลองใหม่อีกครั้ง");
    err.status = 0;
    throw err;
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok || payload?.ok === false) {
    const message =
      payload?.error ||
      (response.status >= 500
        ? "เกิดข้อผิดพลาดจากเซิร์ฟเวอร์ กรุณาลองใหม่อีกครั้ง"
        : "ไม่สามารถดำเนินการได้ กรุณาตรวจสอบข้อมูลอีกครั้ง");
    const err = new Error(message);
    err.status = response.status;
    err.payload = payload;
    throw err;
  }

  return payload;
}
