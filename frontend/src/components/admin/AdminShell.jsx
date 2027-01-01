"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3 as SalesChartIcon,
  Bell as CustomerAlertsIcon,
  ChevronLeft as CollapseSidebarIcon,
  ChevronRight as ExpandSidebarIcon,
  ClipboardList as OrdersIcon,
  ExternalLink as StorefrontIcon,
  Home as HomeIcon,
  Loader2 as LoadingSpinnerIcon,
  LogOut as LogoutIcon,
  Menu as MobileMenuIcon,
  Settings as SettingsIcon,
  Star as CustomerReviewsIcon,
  UtensilsCrossed as MenuCatalogIcon,
  Wallet as FinanceIcon,
  X as CloseDrawerIcon,
} from "lucide-react";
import AdminLoginForm from "./AdminLoginForm";
import AdminForgotPasswordForm from "./AdminForgotPasswordForm";
import { getAdminMe, logoutAdmin } from "../../services/adminAuthService";
import {
  clearAdminMenuCache,
  prefetchAdminMenuCatalog,
} from "../../services/adminMenuService";
import {
  clearAdminOrdersCache,
  getTodayDateTH,
  prefetchAdminOrders,
} from "../../services/adminOrderService";
import {
  fetchAdminSidebarBadges,
  markAdminReviewsSeen,
  SIDEBAR_BADGES_SYNC_EVENT,
} from "../../services/adminSidebarService";

const SIDEBAR_STORAGE_KEY = "luckyahome_admin_sidebar_collapsed";
const SIDEBAR_BADGE_POLL_MS = 15000;

function formatBadgeCount(count) {
  const num = Number(count) || 0;
  if (num <= 0) return null;
  return num > 99 ? "99+" : String(num);
}

const MAIN_NAV_ITEMS = [
  {
    href: "/admin352",
    label: "หน้าหลัก",
    icon: HomeIcon,
    exact: true,
  },
  {
    href: "/admin352/orders",
    label: "รายการออเดอร์",
    icon: OrdersIcon,
    exact: false,
  },
  {
    href: "/admin352/dashboard",
    label: "สรุปยอดขาย",
    icon: SalesChartIcon,
    exact: false,
  },
  {
    href: "/admin352/finance",
    label: "รายรับ-รายจ่าย",
    icon: FinanceIcon,
    exact: false,
  },
  {
    href: "/admin352/menu",
    label: "เมนูสินค้า",
    icon: MenuCatalogIcon,
    exact: false,
  },
  {
    href: "/admin352/reviews",
    label: "รีวิวจากลูกค้า",
    icon: CustomerReviewsIcon,
    exact: false,
  },
  {
    href: "/admin352/customer-alerts",
    label: "แจ้งเตือนลูกค้า",
    icon: CustomerAlertsIcon,
    exact: false,
  },
];

const SETTINGS_NAV_ITEM = {
  href: "/admin352/settings",
  label: "ตั้งค่าร้านค้า",
  icon: SettingsIcon,
  exact: false,
};

const ALL_NAV_ITEMS = [...MAIN_NAV_ITEMS, SETTINGS_NAV_ITEM];

function isNavItemActive(pathname, item) {
  if (!pathname) return false;
  if (item.exact) {
    return pathname === item.href;
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export default function AdminShell({ children }) {
  const pathname = usePathname();
  const [admin, setAdmin] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [authView, setAuthView] = useState("login"); // "login" | "forgot"
  const [loginNotice, setLoginNotice] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pendingPathname, setPendingPathname] = useState(null);
  const [badges, setBadges] = useState({
    activeOrdersCount: 0,
    unreadReviewsCount: 0,
    latestReviewedAt: null,
    serverNow: null,
  });

  const refreshSidebarBadges = useCallback(async () => {
    try {
      const next = await fetchAdminSidebarBadges();
      setBadges((prev) => ({
        ...prev,
        activeOrdersCount: Number(next.activeOrdersCount) || 0,
        unreadReviewsCount: Number(next.unreadReviewsCount) || 0,
        latestReviewedAt: next.latestReviewedAt || prev.latestReviewedAt,
        serverNow: next.serverNow || prev.serverNow,
      }));
    } catch {
      // Keep last known badge counts on transient errors
    }
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (saved === "1") {
        setCollapsed(true);
      }
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        const data = await getAdminMe();
        if (active) {
          setAdmin(data.admin || null);
        }
      } catch {
        if (active) {
          setAdmin(null);
        }
      } finally {
        if (active) {
          setCheckingSession(false);
        }
      }
    }

    checkSession();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setPendingPathname(null);
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!pendingPathname) return undefined;
    const timer = setTimeout(() => {
      setPendingPathname(null);
    }, 5000);
    return () => clearTimeout(timer);
  }, [pendingPathname]);

  useEffect(() => {
    if (!admin) {
      setBadges({
        activeOrdersCount: 0,
        unreadReviewsCount: 0,
        latestReviewedAt: null,
        serverNow: null,
      });
      return undefined;
    }

    refreshSidebarBadges();

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        refreshSidebarBadges();
      }
    }, SIDEBAR_BADGE_POLL_MS);

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        refreshSidebarBadges();
      }
    }

    function handleBadgeSync(event) {
      const patch = event?.detail?.patch;
      if (patch && typeof patch === "object") {
        setBadges((prev) => ({ ...prev, ...patch }));
      } else {
        refreshSidebarBadges();
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener(SIDEBAR_BADGES_SYNC_EVENT, handleBadgeSync);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener(SIDEBAR_BADGES_SYNC_EVENT, handleBadgeSync);
    };
  }, [admin, refreshSidebarBadges]);

  // Clear unread reviews badge once admin enters the reviews page
  useEffect(() => {
    if (!admin) return;
    if (
      pathname === "/admin352/reviews" ||
      pathname?.startsWith("/admin352/reviews/")
    ) {
      const seenCursor = badges.latestReviewedAt || badges.serverNow;
      if (seenCursor) {
        markAdminReviewsSeen(seenCursor);
      }
    }
  }, [admin, pathname, badges.latestReviewedAt, badges.serverNow]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen]);

  function handleToggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage write errors
      }
      return next;
    });
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logoutAdmin();
    } catch {
      // Clear local session state even if network fails
    } finally {
      clearAdminOrdersCache();
      clearAdminMenuCache();
      setAdmin(null);
      setMobileOpen(false);
      setAuthView("login");
      setLoginNotice("ออกจากระบบเรียบร้อยแล้ว");
      setLoggingOut(false);
    }
  }

  function handleNavPrefetch(href) {
    if (href === "/admin352/orders") {
      prefetchAdminOrders(getTodayDateTH());
    } else if (href === "/admin352/menu") {
      prefetchAdminMenuCatalog();
    }
  }

  function handleNavClick(event, href) {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }

    setMobileOpen(false);
    if (href === pathname) {
      setPendingPathname(null);
      return;
    }
    setPendingPathname(href);
  }

  if (checkingSession) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-brand-cream p-6">
        <div className="flex flex-col items-center gap-3 text-stone-600">
          <LoadingSpinnerIcon className="h-7 w-7 animate-spin text-brand-red" />
          <p className="text-sm font-medium">กำลังตรวจสอบสิทธิ์ผู้ดูแลร้าน...</p>
        </div>
      </main>
    );
  }

  if (!admin) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-brand-cream px-4 py-10">
        {authView === "forgot" ? (
          <AdminForgotPasswordForm
            onBackToLogin={() => {
              setLoginNotice("");
              setAuthView("login");
            }}
            onResetSuccess={(message) => {
              setLoginNotice(message);
              setAuthView("login");
            }}
          />
        ) : (
          <AdminLoginForm
            notice={loginNotice}
            onLoginSuccess={(loggedInAdmin) => {
              setLoginNotice("");
              setAdmin(loggedInAdmin);
            }}
            onForgotPassword={() => {
              setLoginNotice("");
              setAuthView("forgot");
            }}
          />
        )}
      </main>
    );
  }

  const effectivePathname = pendingPathname || pathname;
  const activeNav =
    ALL_NAV_ITEMS.find((item) => isNavItemActive(effectivePathname, item)) ||
    MAIN_NAV_ITEMS[0];
  const isSettingsActive = isNavItemActive(
    effectivePathname,
    SETTINGS_NAV_ITEM
  );

  const badgeCountByHref = {
    "/admin352/orders": badges.activeOrdersCount,
    "/admin352/reviews":
      effectivePathname === "/admin352/reviews" ||
      effectivePathname?.startsWith("/admin352/reviews/")
        ? 0
        : badges.unreadReviewsCount,
  };

  const totalMobileBadge =
    (badgeCountByHref["/admin352/orders"] || 0) +
    (badgeCountByHref["/admin352/reviews"] || 0);
  const mobileBadgeText = formatBadgeCount(totalMobileBadge);

  const renderSidebarContent = ({ isCompact, isMobileDrawer }) => (
    <div className="flex h-full flex-col">
      {/* Header row: Brand on left, chevron collapse button on right (GeoSpread-style) */}
      <div
        className={`flex items-center border-b border-white/15 ${
          isCompact
            ? "flex-col gap-3 px-2 py-5"
            : "justify-between gap-2.5 px-5 py-5"
        }`}
      >
        <div className="flex min-w-0 items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/95 p-1.5 shadow-sm">
            <img
              src="/images/logo.png"
              alt="Luckyahome"
              className="h-full w-full object-contain"
            />
          </div>

          {!isCompact && (
            <div className="min-w-0">
              <p className="truncate text-xl font-bold tracking-tight text-white">
                Lucky_ahome
              </p>
              <p className="truncate text-sm font-medium text-red-100">
                Admin Panel
              </p>
            </div>
          )}
        </div>

        {isMobileDrawer ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="ปิดแถบเมนู"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-red-100 transition hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
          >
            <CloseDrawerIcon className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleToggleCollapsed}
            aria-label={isCompact ? "ขยายแถบเมนูด้านข้าง" : "พับแถบเมนูด้านข้าง"}
            title={isCompact ? "ขยายแถบเมนู" : "พับแถบเมนู"}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-red-100 transition hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
          >
            {isCompact ? (
              <ExpandSidebarIcon className="h-5 w-5" />
            ) : (
              <CollapseSidebarIcon className="h-5 w-5" />
            )}
          </button>
        )}
      </div>

      {/* Main Navigation */}
      <nav
        aria-label="เมนูหลักแอดมิน"
        className={`flex-1 space-y-1.5 overflow-y-auto py-4 ${
          isCompact ? "px-2.5" : "px-3.5"
        }`}
      >
        {!isCompact && (
          <p className="mb-2.5 px-3.5 text-sm font-medium tracking-wide text-red-100/85">
            เมนูหลัก
          </p>
        )}

        {MAIN_NAV_ITEMS.map((item) => {
          const NavIcon = item.icon;
          const active = isNavItemActive(effectivePathname, item);
          const badgeCount = badgeCountByHref[item.href] || 0;
          const badgeText = formatBadgeCount(badgeCount);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={(event) => handleNavClick(event, item.href)}
              onMouseEnter={() => handleNavPrefetch(item.href)}
              onFocus={() => handleNavPrefetch(item.href)}
              title={
                isCompact
                  ? badgeText
                    ? `${item.label} (${badgeText})`
                    : item.label
                  : undefined
              }
              aria-label={
                isCompact
                  ? badgeText
                    ? `${item.label} (${badgeText} รายการใหม่)`
                    : item.label
                  : undefined
              }
              aria-current={active ? "page" : undefined}
              className={`group relative flex items-center rounded-xl transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${
                isCompact ? "justify-center px-0 py-3.5" : "gap-3.5 px-4 py-3.5"
              } ${
                active
                  ? "bg-white font-semibold text-brand-red shadow-sm"
                  : "font-medium text-red-50/95 hover:bg-white/15 hover:text-white"
              }`}
            >
              <NavIcon
                className={`h-6 w-6 shrink-0 ${
                  active
                    ? "text-brand-red"
                    : "text-red-100 group-hover:text-white"
                }`}
              />
              {!isCompact && (
                <span className="flex-1 truncate text-lg md:text-[19px]">
                  {item.label}
                </span>
              )}
              {badgeText &&
                (isCompact ? (
                  <span
                    aria-hidden="true"
                    className={`absolute top-1.5 right-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold tabular-nums shadow-xs ${
                      active
                        ? "bg-brand-red text-white"
                        : "bg-white text-brand-red"
                    }`}
                  >
                    {badgeText}
                  </span>
                ) : (
                  <span
                    aria-label={`${badgeCount} รายการ`}
                    className={`ml-auto inline-flex min-w-7 shrink-0 items-center justify-center rounded-full px-2 py-0.5 text-xs font-bold tabular-nums shadow-xs ${
                      active
                        ? "bg-brand-red text-white"
                        : "bg-white text-brand-red"
                    }`}
                  >
                    {badgeText}
                  </span>
                ))}
            </Link>
          );
        })}
      </nav>

      {/* Bottom Footer Section (Settings + Storefront + Logout) */}
      <div
        className={`border-t border-white/15 py-3.5 space-y-1.5 ${
          isCompact ? "px-2.5" : "px-3.5"
        }`}
      >
        <Link
          href={SETTINGS_NAV_ITEM.href}
          onClick={(event) => handleNavClick(event, SETTINGS_NAV_ITEM.href)}
          title={isCompact ? SETTINGS_NAV_ITEM.label : undefined}
          aria-label={isCompact ? SETTINGS_NAV_ITEM.label : undefined}
          aria-current={isSettingsActive ? "page" : undefined}
          className={`group flex items-center rounded-xl transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${
            isCompact ? "justify-center px-0 py-3.5" : "gap-3.5 px-4 py-3.5"
          } ${
            isSettingsActive
              ? "bg-white font-semibold text-brand-red shadow-sm"
              : "font-medium text-red-50/95 hover:bg-white/15 hover:text-white"
          }`}
        >
          <SettingsIcon
            className={`h-6 w-6 shrink-0 ${
              isSettingsActive
                ? "text-brand-red"
                : "text-red-100 group-hover:text-white"
            }`}
          />
          {!isCompact && (
            <span className="truncate text-lg md:text-[19px]">
              {SETTINGS_NAV_ITEM.label}
            </span>
          )}
        </Link>

        <Link
          href="/"
          title={isCompact ? "ดูหน้าร้านลูกค้า" : undefined}
          aria-label={isCompact ? "ดูหน้าร้านลูกค้า" : undefined}
          className={`flex items-center rounded-xl text-lg font-medium text-red-50/95 transition hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 md:text-[19px] ${
            isCompact ? "justify-center py-3.5" : "gap-3.5 px-4 py-3.5"
          }`}
        >
          <StorefrontIcon className="h-6 w-6 shrink-0 text-red-100" />
          {!isCompact && <span>ดูหน้าร้าน</span>}
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          title={isCompact ? "ออกจากระบบ" : undefined}
          aria-label={isCompact ? "ออกจากระบบ" : undefined}
          className={`flex w-full items-center rounded-xl text-lg font-medium text-red-50/95 transition hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 disabled:opacity-60 md:text-[19px] ${
            isCompact ? "justify-center py-3.5" : "gap-3.5 px-4 py-3.5"
          }`}
        >
          {loggingOut ? (
            <LoadingSpinnerIcon className="h-6 w-6 shrink-0 animate-spin text-red-100" />
          ) : (
            <LogoutIcon className="h-6 w-6 shrink-0 text-red-100" />
          )}
          {!isCompact && <span>ออกจากระบบ</span>}
        </button>

        {!isCompact && (
          <div className="mt-2 rounded-xl bg-black/15 px-4 py-2.5 text-red-50">
            <p className="truncate text-base font-semibold text-white">
              {admin.nickname}
            </p>
            <p className="truncate text-sm text-red-100/90">
              {admin.email || `@${admin.username}`}
            </p>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#f8f5f2] text-stone-900">
      {/* Desktop Flush-Left Full-Height Collapsible Sidebar */}
      <aside
        aria-label="แถบนำทางด้านข้าง"
        className={`hidden lg:flex lg:shrink-0 lg:flex-col sticky top-0 h-screen bg-brand-red text-white shadow-lg shadow-brand-red/15 transition-[width] duration-200 ease-out ${
          collapsed ? "w-20" : "w-72 xl:w-80"
        }`}
      >
        {renderSidebarContent({ isCompact: collapsed, isMobileDrawer: false })}
      </aside>

      {/* Mobile Flush-Left Slide-Over Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="เมนูแอดมิน"
        >
          <button
            type="button"
            aria-label="ปิดเมนู"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-stone-900/45 transition-opacity"
          />
          <div className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-brand-red text-white shadow-2xl">
            {renderSidebarContent({ isCompact: false, isMobileDrawer: true })}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile & Tablet Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-brand-sand bg-white/95 px-4 py-3.5 backdrop-blur-sm sm:px-6 lg:hidden">
          <div className="flex min-w-0 items-center gap-3.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label={
                mobileBadgeText
                  ? `เปิดแถบเมนู (${totalMobileBadge} รายการแจ้งเตือน)`
                  : "เปิดแถบเมนู"
              }
              className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-red text-white shadow-sm transition hover:bg-brand-red-dark"
            >
              <MobileMenuIcon className="h-6 w-6" />
              {mobileBadgeText && (
                <span
                  aria-hidden="true"
                  className="absolute -top-1.5 -right-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-amber-400 px-1 text-[10px] font-bold text-stone-900 tabular-nums shadow-xs"
                >
                  {mobileBadgeText}
                </span>
              )}
            </button>
            <div className="min-w-0">
              <p className="truncate text-xl font-bold text-stone-900">
                {activeNav.label}
              </p>
              <p className="truncate text-sm text-stone-500">
                Lucky_ahome • {admin.nickname}
              </p>
            </div>
          </div>

          <Link
            href="/"
            className="shrink-0 rounded-xl border border-stone-200 px-4 py-2 text-base font-medium text-stone-700 transition hover:bg-stone-50"
          >
            หน้าร้าน
          </Link>
        </header>

        {/* Page Container */}
        <main className="flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
