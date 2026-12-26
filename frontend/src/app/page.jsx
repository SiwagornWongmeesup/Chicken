"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  ClipboardList,
  Home,
  X,
} from "lucide-react";
import ShopHeader from "@/components/customer/ShopHeader";
import MenuSection from "@/components/customer/MenuSection";
import MenuItemModal from "@/components/customer/MenuItemModal";
import CartDrawer from "@/components/customer/CartDrawer";
import CheckoutModal from "@/components/customer/CheckoutModal";
import ScrollToTopButton from "@/components/customer/ScrollToTopButton";
import { useCart } from "@/hooks/useCart";
import {
  findMenuItemById,
  getCategories,
  getMenuItems,
  getShopSettings,
  ORDER_STATUS_META,
} from "@/services/shopService";
import {
  createOrder,
  formatQueueCode,
  getActiveQueueCount,
  getLatestOrderToken,
  getMyOrders,
  getOrderByToken,
} from "@/services/orderService";

const ORDER_STATUS_DOT_CLASS = {
  pending: "bg-amber-500",
  preparing: "bg-orange-500",
  ready: "bg-sky-600",
  delivering: "bg-line-green",
  completed: "bg-line-green",
  cancelled: "bg-brand-red",
};

export default function HomePage() {
  const router = useRouter();
  const shop = getShopSettings();
  const categories = getCategories();
  const menuItems = getMenuItems();

  const [selectedCategoryId, setSelectedCategoryId] = useState("all");
  const [activeMenuItem, setActiveMenuItem] = useState(null);
  const [editingCartItem, setEditingCartItem] = useState(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("home"); // home | orders
  const [activeQueueCount, setActiveQueueCount] = useState(0);
  const [latestOrder, setLatestOrder] = useState(null);
  const [myOrders, setMyOrders] = useState([]);

  const {
    items,
    summary,
    quantityByMenuItemId,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
    toOrderPayloadItems,
  } = useCart(shop.deliveryFee);

  const refreshOrderState = () => {
    setActiveQueueCount(getActiveQueueCount());
    const ownedOrders = getMyOrders();
    setMyOrders(ownedOrders);
    const latestToken = getLatestOrderToken();
    if (latestToken) {
      setLatestOrder(getOrderByToken(latestToken));
    }
  };

  useEffect(() => {
    refreshOrderState();
  }, []);

  // Escape key & scroll lock for "ออเดอร์ของฉัน" sheet
  useEffect(() => {
    if (activeTab !== "orders") return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setActiveTab("home");
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeTab]);

  const handleSelectTab = (tab) => {
    if (tab === "orders") {
      refreshOrderState();
    }
    setActiveTab(tab);
  };

  const handleEditCartItem = (cartEntry) => {
    const targetMenu = findMenuItemById(cartEntry.menuItemId);
    if (!targetMenu) return;
    setIsCartOpen(false);
    setEditingCartItem(cartEntry);
    setActiveMenuItem(targetMenu);
  };

  const handleProceedCheckout = () => {
    setActiveTab("home");
    setIsCartOpen(false);
    setIsCheckoutOpen(true);
  };

  const handleSubmitOrder = async (checkoutForm) => {
    const createdOrder = await createOrder({
      ...checkoutForm,
      items: toOrderPayloadItems(),
    });

    clearCart();
    setIsCheckoutOpen(false);
    refreshOrderState();
    router.push(`/orders/${createdOrder.trackingToken}`);
  };

  return (
    <div className="min-h-screen bg-brand-cream pb-36 lg:pb-12">
      <ShopHeader
        shop={shop}
        activeQueueCount={activeQueueCount}
        cartCount={summary.totalQuantity}
        onOpenCart={() => {
          setActiveTab("home");
          setIsCartOpen(true);
        }}
        latestOrder={latestOrder}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        myOrdersCount={myOrders.length}
      />

      {/* Responsive Container: 1-column on mobile, 2-pane (Menu + Sticky Cart) on Desktop */}
      <main className="mx-auto max-w-6xl px-4 sm:px-6 lg:pt-6">
        <div className="lg:grid lg:grid-cols-12 lg:items-start lg:gap-7">
          <div className="lg:col-span-8">
            <MenuSection
              categories={categories}
              menuItems={menuItems}
              selectedCategoryId={selectedCategoryId}
              onSelectCategory={setSelectedCategoryId}
              onSelectMenuItem={(menuItem) => {
                setEditingCartItem(null);
                setActiveMenuItem(menuItem);
              }}
              isShopOpen={shop.isOpen}
              quantityByMenuItemId={quantityByMenuItemId}
            />
          </div>

          <div className="hidden lg:col-span-4 lg:block">
            <CartDrawer
              variant="sidebar"
              isOpen={false}
              isShopOpen={shop.isOpen}
              onOpen={() => setIsCartOpen(true)}
              onClose={() => setIsCartOpen(false)}
              items={items}
              summary={summary}
              onUpdateQuantity={updateQuantity}
              onRemoveItem={removeItem}
              onEditItem={handleEditCartItem}
              onProceedCheckout={handleProceedCheckout}
            />
          </div>
        </div>
      </main>

      {activeMenuItem && (
        <MenuItemModal
          key={`${activeMenuItem.id}-${editingCartItem?.cartKey || "new"}`}
          menuItem={activeMenuItem}
          initialEditItem={editingCartItem}
          onClose={() => {
            setActiveMenuItem(null);
            setEditingCartItem(null);
          }}
          onConfirmAdd={addItem}
        />
      )}

      {/* Mobile/Tablet Floating Bar + Cart Drawer */}
      <CartDrawer
        variant="mobile"
        isOpen={isCartOpen}
        isShopOpen={shop.isOpen}
        onOpen={() => {
          setActiveTab("home");
          setIsCartOpen(true);
        }}
        onClose={() => setIsCartOpen(false)}
        items={items}
        summary={summary}
        onUpdateQuantity={updateQuantity}
        onRemoveItem={removeItem}
        onEditItem={handleEditCartItem}
        onProceedCheckout={handleProceedCheckout}
      />

      {isCheckoutOpen && (
        <CheckoutModal
          shop={shop}
          items={items}
          summary={summary}
          activeQueueCount={activeQueueCount}
          onClose={() => setIsCheckoutOpen(false)}
          onSubmitOrder={handleSubmitOrder}
        />
      )}

      {/* My Orders History Sheet (privacy-safe: only orders placed from this device) */}
      {activeTab === "orders" && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-stone-950/50 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setActiveTab("home")}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="my-orders-dialog-title"
            className="flex max-h-[82vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl md:max-w-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
              <div>
                <h2
                  id="my-orders-dialog-title"
                  className="text-base font-bold text-stone-900"
                >
                  ออเดอร์ของฉัน
                </h2>
                <p className="text-xs text-stone-600">
                  แสดงเฉพาะรายการที่คุณสั่งจากเครื่องนี้
                </p>
              </div>
              <button
                type="button"
                aria-label="ปิดหน้าต่างออเดอร์ของฉัน"
                onClick={() => setActiveTab("home")}
                className="flex h-10 w-10 items-center justify-center rounded-full text-stone-600 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
              {myOrders.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-sm font-semibold text-stone-700">
                    ยังไม่มีออเดอร์ที่คุณสั่งในเครื่องนี้
                  </p>
                  <p className="mt-1 text-xs text-stone-600">
                    เลือกเมนูและส่งสลิปเพื่อรับเลขคิวและติดตามสถานะได้เลย
                  </p>
                </div>
              ) : (
                myOrders.map((order) => {
                  const meta = ORDER_STATUS_META[order.status] || ORDER_STATUS_META.pending;
                  return (
                    <Link
                      key={order.trackingToken}
                      href={`/orders/${order.trackingToken}`}
                      onClick={() => setActiveTab("home")}
                      className="flex items-center justify-between rounded-2xl border border-rose-200/70 bg-brand-cream p-3.5 transition hover:border-rose-300"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <span className="text-sm font-bold tabular-nums text-brand-red">
                            คิว #{formatQueueCode(order.queueNumber)}
                          </span>
                          <span aria-hidden="true" className="text-stone-300">
                            |
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-800">
                            <span
                              aria-hidden="true"
                              className={`h-2 w-2 shrink-0 rounded-full ${
                                ORDER_STATUS_DOT_CLASS[order.status] || "bg-amber-500"
                              }`}
                            />
                            {meta.shortLabel}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-xs text-stone-700">
                          {order.items
                            .map((it) => `${it.itemNameSnapshot} x${it.quantity}`)
                            .join(", ")}
                        </p>
                        <p className="mt-0.5 text-xs font-bold tabular-nums text-stone-900">
                          {order.totalAmount}.-
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-stone-500" />
                    </Link>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile/Tablet Bottom Navigation — 2 focused tabs + iOS safe-area padding */}
      <nav
        aria-label="เมนูล่าง"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-rose-200/70 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid max-w-xl grid-cols-2 py-2">
          <button
            type="button"
            aria-current={activeTab === "home" ? "page" : undefined}
            onClick={() => handleSelectTab("home")}
            className={`flex min-h-12 flex-col items-center justify-center gap-1 text-sm font-semibold transition ${
              activeTab === "home" ? "text-brand-red" : "text-stone-600 hover:text-stone-900"
            }`}
          >
            <Home className="h-5 w-5" />
            <span>หน้าหลัก</span>
          </button>

          <button
            type="button"
            aria-current={activeTab === "orders" ? "page" : undefined}
            onClick={() => handleSelectTab("orders")}
            className={`relative flex min-h-12 flex-col items-center justify-center gap-1 text-sm font-semibold transition ${
              activeTab === "orders" ? "text-brand-red" : "text-stone-600 hover:text-stone-900"
            }`}
          >
            <ClipboardList className="h-5 w-5" />
            <span>ออเดอร์ของฉัน</span>
            {myOrders.length > 0 && (
              <span className="absolute top-1 right-1/3 rounded-full bg-brand-red px-1.5 text-[11px] font-bold tabular-nums text-white">
                {myOrders.length}
              </span>
            )}
          </button>
        </div>
      </nav>

      <ScrollToTopButton
        hasFloatingCartBar={items.length > 0 && !isCartOpen}
        isOverlayOpen={
          Boolean(activeMenuItem) ||
          isCartOpen ||
          isCheckoutOpen ||
          activeTab === "orders"
        }
      />
    </div>
  );
}
