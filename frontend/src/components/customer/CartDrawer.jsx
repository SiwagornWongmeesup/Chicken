"use client";

import { useEffect } from "react";
import {
  ChevronRight as ChevronRightIcon,
  Minus as MinusIcon,
  Pencil as EditIcon,
  Plus as PlusIcon,
  ShoppingBag as ShoppingBagIcon,
  ShoppingCart as ShoppingCartIcon,
  Trash2 as TrashIcon,
  UtensilsCrossed as MenuFallbackIcon,
  X as CloseIcon,
} from "lucide-react";
import { formatSelectedOptionsSummary } from "@/services/shopService";

function CartContent({
  items,
  summary,
  variant,
  isShopOpen,
  onUpdateQuantity,
  onRemoveItem,
  onEditItem,
  onProceedCheckout,
}) {
  return (
    <>
      {/* Cart Items List */}
      <div className="flex-1 divide-y divide-stone-100 overflow-y-auto px-5 py-2">
        {items.length === 0 ? (
          <div className="py-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-blush text-brand-red">
              <ShoppingBagIcon className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-semibold text-stone-800">
              ยังไม่มีรายการอาหารในตะกร้า
            </p>
            <p className="mt-1 text-xs text-stone-600">
              {variant === "sidebar"
                ? "กดเลือกเมนูทางด้านซ้ายเพื่อเพิ่มลงตะกร้าได้เลย"
                : "กดเลือกเมนูที่ต้องการเพื่อเริ่มสั่งอาหาร"}
            </p>
          </div>
        ) : (
          items.map((entry) => (
            <div key={entry.cartKey} className="flex items-start gap-3 py-3.5">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-rose-100 bg-brand-cream">
                {entry.imageUrl ? (
                  <img
                    src={entry.imageUrl}
                    alt={entry.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className="flex h-full w-full items-center justify-center text-stone-300"
                  >
                    <MenuFallbackIcon className="h-5 w-5" />
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="line-clamp-2 text-base font-bold leading-snug text-stone-900">
                      {entry.name}
                    </p>
                    {entry.selectedOptions.length > 0 && (
                      <p className="mt-0.5 text-sm text-stone-600">
                        {formatSelectedOptionsSummary(entry.selectedOptions)}
                      </p>
                    )}
                    {entry.itemNote && (
                      <p className="mt-0.5 text-sm font-medium text-brand-red">
                        หมายเหตุ: {entry.itemNote}
                      </p>
                    )}
                  </div>

                  <p className="shrink-0 text-base font-bold tabular-nums text-stone-900">
                    {entry.unitTotalPrice * entry.quantity}.-
                  </p>
                </div>

                {/* Controls: Edit left, Quantity stepper right, Delete cleanly separated */}
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    {onEditItem && (
                      <button
                        type="button"
                        onClick={() => onEditItem(entry)}
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 hover:text-stone-900"
                      >
                        <EditIcon className="h-3.5 w-3.5" />
                        แก้ไข
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onRemoveItem(entry.cartKey)}
                      aria-label={`ลบ ${entry.name} ออกจากตะกร้า`}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-stone-600 hover:bg-brand-blush hover:text-brand-red"
                    >
                      <TrashIcon className="h-3.5 w-3.5" />
                      ลบ
                    </button>
                  </div>

                  <div className="flex items-center rounded-xl border border-stone-200 bg-stone-50">
                    <button
                      type="button"
                      onClick={() => onUpdateQuantity(entry.cartKey, -1)}
                      aria-label={`ลดจำนวน ${entry.name}`}
                      className="flex h-9 w-9 items-center justify-center text-stone-700 hover:text-brand-red"
                    >
                      <MinusIcon className="h-4 w-4" />
                    </button>
                    <span className="w-7 text-center text-xs font-bold tabular-nums text-stone-900">
                      {entry.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => onUpdateQuantity(entry.cartKey, 1)}
                      aria-label={`เพิ่มจำนวน ${entry.name}`}
                      className="flex h-9 w-9 items-center justify-center text-stone-700 hover:text-brand-red"
                    >
                      <PlusIcon className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer Price Breakdown + Clear Checkout CTA */}
      {items.length > 0 && (
        <div className="space-y-2.5 border-t border-stone-200 bg-white px-5 pt-4 pb-5">
          <div className="space-y-1 text-sm text-stone-600">
            <div className="flex items-center justify-between">
              <span>ค่าอาหาร ({summary.totalQuantity} รายการ)</span>
              <span className="font-semibold tabular-nums text-stone-800">
                {summary.subtotal}.-
              </span>
            </div>
            {summary.deliveryFee > 0 && (
              <div className="flex items-center justify-between">
                <span>ค่าจัดส่ง</span>
                <span className="font-semibold tabular-nums text-stone-800">
                  {summary.deliveryFee}.-
                </span>
              </div>
            )}
          </div>

          <div className="flex items-baseline justify-between border-t border-stone-100 pt-2">
            <span className="text-base font-bold text-stone-900">ยอดรวมทั้งหมด</span>
            <span className="text-2xl font-bold tabular-nums text-brand-red">
              {summary.totalAmount}.-
            </span>
          </div>

          <button
            type="button"
            disabled={!isShopOpen}
            onClick={onProceedCheckout}
            className="flex w-full items-center justify-center gap-1 rounded-full bg-brand-red py-3.5 text-base font-bold text-white shadow-sm transition hover:bg-brand-red-dark active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-600"
          >
            {isShopOpen ? (
              <>
                ไปหน้าชำระเงินและกรอกที่อยู่
                <ChevronRightIcon className="h-4 w-4" />
              </>
            ) : (
              "ร้านปิดรับออเดอร์ชั่วคราว"
            )}
          </button>
        </div>
      )}
    </>
  );
}

export default function CartDrawer({
  isOpen,
  onOpen,
  onClose,
  items,
  summary,
  isShopOpen = true,
  onUpdateQuantity,
  onRemoveItem,
  onEditItem,
  onProceedCheckout,
  variant = "mobile",
}) {
  useEffect(() => {
    if (!isOpen || variant !== "mobile") return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, variant, onClose]);

  // Desktop sticky cart sidebar card
  if (variant === "sidebar") {
    return (
      <aside
        aria-label="ตะกร้าสินค้า"
        className="sticky top-24 flex max-h-[calc(100vh-7rem)] flex-col overflow-hidden rounded-3xl border border-rose-200/70 bg-white shadow-xs"
      >
        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingCartIcon className="h-5 w-5 text-brand-red" />
            <h2 className="text-base font-bold text-stone-900">ตะกร้าสินค้า</h2>
          </div>
          <span className="rounded-full bg-brand-blush px-2.5 py-0.5 text-xs font-bold tabular-nums text-brand-red">
            {summary.totalQuantity} รายการ
          </span>
        </div>

        <CartContent
          items={items}
          summary={summary}
          variant="sidebar"
          isShopOpen={isShopOpen}
          onUpdateQuantity={onUpdateQuantity}
          onRemoveItem={onRemoveItem}
          onEditItem={onEditItem}
          onProceedCheckout={onProceedCheckout}
        />
      </aside>
    );
  }

  return (
    <>
      {/* Mobile/Tablet Floating cart CTA above safe-area bottom bar */}
      {items.length > 0 && !isOpen && (
        <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 px-4 lg:hidden">
          <div className="mx-auto max-w-xl">
            <button
              type="button"
              onClick={onOpen}
              className="flex w-full items-center justify-between rounded-full bg-brand-red px-5 py-3.5 text-white shadow-lg shadow-red-950/25 transition hover:bg-brand-red-dark active:scale-[0.99]"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-white text-xs font-bold tabular-nums text-brand-red">
                  {summary.totalQuantity}
                </span>
                <span className="text-sm font-bold">ดูตะกร้าสินค้า</span>
              </div>
              <span className="text-base font-bold tabular-nums">{summary.totalAmount}.-</span>
            </button>
          </div>
        </div>
      )}

      {/* Mobile/Tablet Cart Modal Sheet */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/55 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={onClose}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-drawer-title"
            className="flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
              <div className="flex items-center gap-2">
                <ShoppingCartIcon className="h-5 w-5 text-brand-red" />
                <h2 id="cart-drawer-title" className="text-base font-bold text-stone-900">
                  ตะกร้าสินค้า
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="ปิดตะกร้าสินค้า"
                className="flex h-10 w-10 items-center justify-center rounded-full text-stone-600 hover:bg-stone-100"
              >
                <CloseIcon className="h-5 w-5" />
              </button>
            </div>

            <CartContent
              items={items}
              summary={summary}
              variant="mobile"
              isShopOpen={isShopOpen}
              onUpdateQuantity={onUpdateQuantity}
              onRemoveItem={onRemoveItem}
              onEditItem={onEditItem}
              onProceedCheckout={onProceedCheckout}
            />
          </div>
        </div>
      )}
    </>
  );
}
