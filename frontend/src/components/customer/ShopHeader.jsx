"use client";

import Link from "next/link";
import {
  ChevronRight,
  ClipboardList,
  Home,
  ShoppingCart,
  UserCircle2,
} from "lucide-react";
import { formatQueueCode } from "@/services/orderService";

export default function ShopHeader({
  shop,
  activeQueueCount,
  cartCount,
  onOpenCart,
  latestOrder,
  activeTab,
  onSelectTab,
}) {
  return (
    <header className="bg-[#C61B26] text-white">
      {/* Top Crimson App Bar */}
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 pt-4 pb-6 sm:px-6 lg:py-10 ">
        <div className="flex items-center gap-3 sm:gap-3.5">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white p-1 shadow-xs ring-1 ring-white/40 sm:h-[72px] sm:w-[72px] lg:h-20 lg:w-20">
            <img
              src="/images/logo.png"
              alt={`โลโก้ร้าน ${shop.shopName}`}
              className="h-full w-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-bold leading-tight tracking-tight sm:text-2xl lg:text-3xl">
              {shop.shopName}
            </h1>
            <p className="mt-0.5 text-sm leading-snug text-rose-100 sm:text-base">
              {shop.tagline}
            </p>
          </div>
        </div>

        {/* Desktop Navigation Links */}
        <nav className="hidden items-center gap-1 rounded-full bg-black/15 p-1 lg:flex">
          <button
            type="button"
            onClick={() => onSelectTab?.("home")}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold transition ${
              activeTab === "home"
                ? "bg-white text-[#C61B26] shadow-xs"
                : "text-rose-50 hover:bg-white/10"
            }`}
          >
            <Home className="h-4 w-4" />
            หน้าหลัก
          </button>
          <button
            type="button"
            onClick={() => onSelectTab?.("orders")}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold transition ${
              activeTab === "orders"
                ? "bg-white text-[#C61B26] shadow-xs"
                : "text-rose-50 hover:bg-white/10"
            }`}
          >
            <ClipboardList className="h-4 w-4" />
            คำสั่งซื้อ
          </button>
          <button
            type="button"
            onClick={() => onSelectTab?.("account")}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold transition ${
              activeTab === "account"
                ? "bg-white text-[#C61B26] shadow-xs"
                : "text-rose-50 hover:bg-white/10"
            }`}
          >
            <UserCircle2 className="h-4 w-4" />
            บัญชีของฉัน
          </button>
        </nav>

        {/* Cart Button (visible on mobile/tablet; on desktop shows badge & opens drawer if clicked) */}
        <div className="flex items-center gap-2.5">
          {latestOrder && (
            <Link
              href={`/orders/${latestOrder.trackingToken}`}
              className="hidden items-center gap-2 rounded-full bg-white/15 px-3.5 py-2 text-xs font-semibold text-white ring-1 ring-white/25 transition hover:bg-white/25 lg:inline-flex"
            >
              <span className="rounded-md bg-amber-400 px-1.5 py-0.5 text-[11px] font-bold text-stone-900">
                #{formatQueueCode(latestOrder.queueNumber)}
              </span>
              ติดตามออเดอร์ล่าสุด
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          )}

          <button
            type="button"
            onClick={onOpenCart}
            aria-label="เปิดตะกร้าสินค้า"
            className="relative flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 active:scale-95 lg:hidden"
          >
            <ShoppingCart className="h-5 w-5" />
            <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1 text-[11px] font-bold text-stone-900 shadow-xs">
              {cartCount}
            </span>
          </button>
        </div>
      </div>

      {/* Curved Warm Cream Hero Banner */}
      <div className="rounded-t-[28px] bg-[#FFF9F5] text-stone-900 lg:rounded-t-none">
        <div className="mx-auto max-w-6xl px-4 pt-4 sm:px-6 lg:pt-6">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#FDECE7] via-[#FFF4EE] to-[#FDE2DE] px-5 py-5 shadow-xs ring-1 ring-rose-200/60 sm:px-7 sm:py-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="relative z-10 space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-[#C61B26] ring-1 ring-rose-200">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        shop.isOpen ? "bg-emerald-500 animate-pulse" : "bg-stone-400"
                      }`}
                    />
                    {shop.isOpen ? "เปิดรับออเดอร์ • จัดส่งเท่านั้น" : "ปิดรับออเดอร์ชั่วคราว"}
                  </span>
                </div>

                <h2 className="whitespace-pre-line text-xl font-bold leading-snug text-stone-900 sm:text-3xl lg:whitespace-normal">
                  {shop.heroTitle.replace("\n", " ")}
                </h2>

              </div>

              <div className="flex items-center sm:justify-end">
                <div className="flex w-full items-center justify-between rounded-2xl bg-white/85 px-4 py-2.5 shadow-xs ring-1 ring-rose-100 sm:block sm:w-auto sm:min-w-[104px] sm:px-5 sm:py-3.5 sm:text-center">
                  <p className="text-xs font-semibold text-stone-600 sm:text-[11px] sm:text-stone-500">
                    คิวก่อนหน้า
                  </p>
                  <div className="flex items-baseline gap-1.5 sm:mt-0.5 sm:block">
                    <span className="text-2xl font-extrabold leading-none tabular-nums text-[#C61B26] sm:block sm:text-3xl">
                      {activeQueueCount}
                    </span>
                    <span className="text-xs font-medium text-stone-500 sm:mt-0.5 sm:block sm:text-[11px]">
                      ออเดอร์
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Mobile/Tablet quick latest-order pill */}
          {latestOrder && (
            <Link
              href={`/orders/${latestOrder.trackingToken}`}
              className="mt-3 flex items-center justify-between rounded-2xl bg-[#FDEAEA] px-4 py-2.5 text-sm text-stone-900 ring-1 ring-rose-200/80 transition hover:bg-rose-100 lg:hidden"
            >
              <div className="flex items-center gap-2.5">
                <span className="rounded-lg bg-[#C61B26] px-2 py-0.5 text-xs font-bold text-white">
                  #{formatQueueCode(latestOrder.queueNumber)}
                </span>
                <span className="text-xs font-semibold text-stone-800 sm:text-sm">
                  ติดตามสถานะออเดอร์ล่าสุดของคุณ
                </span>
              </div>
              <ChevronRight className="h-4 w-4 text-[#C61B26]" />
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
