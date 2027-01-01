import { apiRequest } from "./apiClient";

const REVIEWS_SEEN_AT_KEY = "luckyahome_admin_reviews_seen_at_v1";
export const SIDEBAR_BADGES_SYNC_EVENT = "luckyahome:admin-sidebar-badges-sync";

export function getAdminReviewsSeenAt() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(REVIEWS_SEEN_AT_KEY);
    if (!raw) return null;
    const parsed = new Date(raw);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  } catch {
    return null;
  }
}

/**
 * Persists the server-side timestamp of the latest review seen by admin.
 * Only moves forward so older responses never rewind the seen cursor.
 */
export function markAdminReviewsSeen(timestampIso) {
  if (typeof window === "undefined" || !timestampIso) return;
  const incomingDate = new Date(timestampIso);
  if (Number.isNaN(incomingDate.getTime())) return;

  try {
    const existingRaw = window.localStorage.getItem(REVIEWS_SEEN_AT_KEY);
    const existingDate = existingRaw ? new Date(existingRaw) : null;
    if (
      !existingDate ||
      Number.isNaN(existingDate.getTime()) ||
      incomingDate.getTime() >= existingDate.getTime()
    ) {
      window.localStorage.setItem(REVIEWS_SEEN_AT_KEY, incomingDate.toISOString());
    }
  } catch {
    // Ignore storage write errors
  }

  notifyAdminSidebarBadges({ unreadReviewsCount: 0 });
}

/**
 * Notifies AdminShell to immediately patch badge counts (0 extra API calls)
 * or trigger a background refresh when patch is omitted.
 */
export function notifyAdminSidebarBadges(patch = null) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(SIDEBAR_BADGES_SYNC_EVENT, {
      detail: { patch },
    })
  );
}

export async function fetchAdminSidebarBadges() {
  const seenAt = getAdminReviewsSeenAt();
  const params = new URLSearchParams();
  if (seenAt) {
    params.set("reviewsSince", seenAt);
  }
  const query = params.toString();

  const data = await apiRequest(
    `/api/admin352/sidebar-badges${query ? `?${query}` : ""}`,
    {
      method: "GET",
      credentials: "include",
    }
  );

  return (
    data.badges || {
      activeOrdersCount: 0,
      pendingOrdersCount: 0,
      preparingOrdersCount: 0,
      unreadReviewsCount: 0,
      totalReviews: 0,
      latestReviewedAt: null,
      serverNow: null,
    }
  );
}
