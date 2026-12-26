"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ChevronRight,
  ClipboardList,
  Clock,
  Flame,
  Home,
  MessageCircle,
  ShoppingCart,
  Store,
} from "lucide-react";
import { formatQueueCode } from "@/services/orderService";
import {
  getQueueStatusInfo,
  getShopOpenStatus,
  ORDER_STATUS_META,
} from "@/services/shopService";

const ORDER_STATUS_DOT_CLASS = {
  pending: "bg-amber-500",
  preparing: "bg-orange-500",
  ready: "bg-sky-600",
  delivering: "bg-line-green",
  completed: "bg-line-green",
  cancelled: "bg-brand-red",
};

export default function ShopHeader({
  shop,
  activeQueueCount,
  cartCount,
  onOpenCart,
  latestOrder,
  activeTab,
  onSelectTab,
  myOrdersCount,
}) {
  const latestStatusMeta = latestOrder
    ? ORDER_STATUS_META[latestOrder.status] || ORDER_STATUS_META.pending
    : null;
  const openStatus = getShopOpenStatus(shop.isOpen);
  const queueInfo = getQueueStatusInfo(activeQueueCount, shop.isOpen);

  return (
    <>
      {/* Site App Bar — disciplined proportions so 1024px+ stays cleanly on one row */}
      <header className="sticky top-0 z-30 bg-brand-red text-white shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:py-4">
          <button
            type="button"
            onClick={() => onSelectTab?.("home")}
            className="flex shrink-0 items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25 lg:h-12 lg:w-12">
              <Flame className="h-5 w-5 text-amber-300 lg:h-6 lg:w-6" />
            </span>
            <span>
              <span className="block text-lg font-bold leading-tight tracking-tight lg:text-2xl">
                {shop.shopName}
              </span>
              <span className="block text-xs text-rose-100 lg:text-sm">
                {shop.tagline}
              </span>
            </span>
          </button>

          {/* Desktop Navigation — concise, no wrapping, zero fake Mock tabs */}
          <nav
            aria-label="เมนูหลัก"
            className="hidden items-center gap-1 rounded-full bg-black/15 p-1 lg:flex"
          >
            <button
              type="button"
              aria-current={activeTab === "home" ? "page" : undefined}
              onClick={() => onSelectTab?.("home")}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-white ${
                activeTab === "home"
                  ? "bg-white text-brand-red shadow-xs"
                  : "text-rose-50 hover:bg-white/10"
              }`}
            >
              <Home className="h-4 w-4" />
              หน้าหลัก
            </button>

            <button
              type="button"
              aria-current={activeTab === "orders" ? "page" : undefined}
              onClick={() => onSelectTab?.("orders")}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-white ${
                activeTab === "orders"
                  ? "bg-white text-brand-red shadow-xs"
                  : "text-rose-50 hover:bg-white/10"
              }`}
            >
              <ClipboardList className="h-4 w-4" />
              ออเดอร์ของฉัน
              {myOrdersCount > 0 && (
                <span className="rounded-full bg-amber-300 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-stone-900">
                  {myOrdersCount}
                </span>
              )}
            </button>

            <a
              href={shop.lineOaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold text-rose-50 transition hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white"
            >
              <MessageCircle className="h-4 w-4" />
              ทักไลน์ร้าน
            </a>
          </nav>

          {/* Right action: Latest order pill on desktop / Cart button on mobile */}
          <div className="flex shrink-0 items-center gap-2">
            {latestOrder && (
              <Link
                href={`/orders/${latestOrder.trackingToken}`}
                className="hidden items-center gap-2 whitespace-nowrap rounded-full bg-white/15 px-3.5 py-2 text-xs font-semibold text-white ring-1 ring-white/25 transition hover:bg-white/25 lg:inline-flex"
              >
                <span className="rounded-md bg-amber-300 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-stone-900">
                  คิว #{formatQueueCode(latestOrder.queueNumber)}
                </span>
                <span>{latestStatusMeta?.shortLabel}</span>
                <ChevronRight className="h-4 w-4" />
              </Link>
            )}

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`เปิดตะกร้าสินค้า (${cartCount} รายการ)`}
              className="relative flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 active:scale-95 lg:hidden"
            >
              <ShoppingCart className="h-5 w-5" />
              <span className="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-300 px-1 text-[11px] font-bold tabular-nums text-stone-900 shadow-xs">
                {cartCount}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Storefront Hero Strip (outside <header> for clean landmarks, single queue indicator) */}
      <section className="mx-auto max-w-6xl px-4 pt-4 sm:px-6 lg:pt-6">
        <div
          className={`overflow-hidden rounded-3xl border bg-white shadow-xs ${
            shop.isOpen ? "border-rose-200/70" : "border-stone-300"
          }`}
        >
          {/* Prominent Storefront Open / Closed Signboard (driven by shop.isOpen from backend) */}
          {shop.isOpen ? (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 bg-line-green px-4 py-2.5 text-white sm:px-6"
            >
              <div className="flex items-center gap-2">
                <Store className="h-4 w-4 shrink-0 text-amber-200" />
                <span className="text-sm font-bold tracking-tight">
                  {openStatus.headline}
                </span>
              </div>
              <span className="text-xs font-medium text-white/95 sm:text-sm">
                {openStatus.detail}
              </span>
            </div>
          ) : (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-3 bg-stone-900 px-4 py-3 text-white sm:px-6"
            >
              <div className="flex items-start gap-2.5 sm:items-center">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300 sm:mt-0" />
                <div className="space-y-0.5">
                  <p className="text-sm font-bold tracking-tight text-white">
                    {openStatus.headline}
                  </p>
                  <p className="text-xs text-stone-200">{openStatus.detail}</p>
                </div>
              </div>
              <a
                href={shop.lineOaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-line-green px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                สอบถามทาง LINE
              </a>
            </div>
          )}

          <div className="grid grid-cols-1 items-center gap-4 p-4 sm:grid-cols-12 sm:p-6">
            <div className="space-y-3 sm:col-span-7 lg:col-span-8">
              <h1 className="text-xl font-bold leading-snug text-stone-900 sm:text-2xl lg:text-3xl">
                {shop.heroTitle}
              </h1>

              {shop.announcement && (
                <p className="max-w-xl text-xs leading-relaxed text-stone-600 sm:text-sm">
                  {shop.announcement}
                </p>
              )}

              {/* Clean bottom meta row separated by | — no pill badges */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-brand-sand pt-3 text-xs sm:text-sm">
                <span className="inline-flex items-center gap-1.5 font-semibold text-stone-800">
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 rounded-full ${
                      shop.isOpen ? "bg-line-green" : "bg-stone-400"
                    }`}
                  />
                  {openStatus.shortLabel}
                </span>

                <span aria-hidden="true" className="text-stone-300">
                  |
                </span>

                <span
                  className={`inline-flex items-center gap-1.5 tabular-nums ${
                    queueInfo.state === "busy"
                      ? "font-semibold text-brand-red"
                      : queueInfo.state === "idle"
                        ? "font-medium text-stone-700"
                        : "font-medium text-stone-500"
                  }`}
                >
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  {queueInfo.label}
                </span>
              </div>
            </div>

            <div className="sm:col-span-5 lg:col-span-4">
              <div className="aspect-[16/9] overflow-hidden rounded-2xl border border-rose-100 bg-brand-cream sm:aspect-[4/3]">
                <img
                  src={shop.heroImageUrl}
                  alt={`เมนูซิกเนเจอร์ของร้าน ${shop.shopName}`}
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Mobile/Tablet latest-order shortcut — clean inline row, no stacked pills */}
        {latestOrder && (
          <Link
            href={`/orders/${latestOrder.trackingToken}`}
            className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-brand-sand bg-white px-4 py-3 text-sm text-stone-900 shadow-xs transition hover:border-rose-200 hover:bg-brand-cream lg:hidden"
          >
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm">
                <span className="font-bold tabular-nums text-brand-red">
                  คิว #{formatQueueCode(latestOrder.queueNumber)}
                </span>
                <span aria-hidden="true" className="text-stone-300">
                  |
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-stone-800">
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      ORDER_STATUS_DOT_CLASS[latestOrder.status] || "bg-amber-500"
                    }`}
                  />
                  {latestStatusMeta?.shortLabel}
                </span>
              </div>
              <p className="text-xs text-stone-500">แตะเพื่อติดตามสถานะออเดอร์ของคุณ</p>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-stone-400" />
          </Link>
        )}
      </section>
    </>
  );
}
