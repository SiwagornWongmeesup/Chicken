"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle as AlertCircleIcon,
  ChevronRight as ChevronRightIcon,
  ClipboardList as ClipboardListIcon,
  Home as HomeIcon,
  RefreshCw as RefreshIcon,
  X as CloseIcon,
} from "lucide-react";
import ShopHeader from "@/components/customer/ShopHeader";
import MenuSection from "@/components/customer/MenuSection";
import MenuItemModal from "@/components/customer/MenuItemModal";
import CartDrawer from "@/components/customer/CartDrawer";
import CheckoutModal from "@/components/customer/CheckoutModal";
import ScrollToTopButton from "@/components/customer/ScrollToTopButton";
import ShopAnnouncementModal from "@/components/customer/ShopAnnouncementModal";
import { useCart } from "@/hooks/useCart";
import {
  DEFAULT_SHOP_SETTINGS,
  DELIVERY_ZONES,
  fetchMenuCatalog,
  fetchShopOverview,
  ORDER_STATUS_META,
} from "@/services/shopService";
import {
  createOrder,
  formatQueueCode,
  getLatestOrderToken,
  getMyOrders,
  getOrderByToken,
} from "@/services/orderService";
import { hasAnnouncementContent } from "@/services/adminAlertService";

const ORDER_STATUS_DOT_CLASS = {
  pending: "bg-amber-500",
  preparing: "bg-orange-500",
  ready: "bg-sky-600",
  delivering: "bg-line-green",
  completed: "bg-line-green",
  cancelled: "bg-brand-red",
};

const DISMISSED_ANNOUNCEMENT_KEY = "luckyahome_dismissed_announcement_v1";
const VISITED_HOME_SESSION_KEY = "luckyahome_visited_home_v1";
const ORDERS_TAB_REFRESH_COOLDOWN_MS = 15_000;

export default function HomePage() {
  const router = useRouter();
  const [shop, setShop] = useState(DEFAULT_SHOP_SETTINGS);
  const [categories, setCategories] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [deliveryZones, setDeliveryZones] = useState(DELIVERY_ZONES);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState("");

  const [selectedCategoryId, setSelectedCategoryId] = useState("all");
  const [activeMenuItem, setActiveMenuItem] = useState(null);
  const [editingCartItem, setEditingCartItem] = useState(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isAnnouncementOpen, setIsAnnouncementOpen] = useState(false);
  const [isCheckingShopStatus, setIsCheckingShopStatus] = useState(false);
  const [checkoutNotice, setCheckoutNotice] = useState("");
  const [activeTab, setActiveTab] = useState("home"); // home | orders
  const [activeQueueCount, setActiveQueueCount] = useState(null);
  const [latestOrder, setLatestOrder] = useState(null);
  const [myOrders, setMyOrders] = useState([]);
  const lastOrdersRefreshAtRef = useRef(0);
  const overlayHistoryPushedRef = useRef(false);
  const closingOverlayFromPopstateRef = useRef(false);
  const skipOverlayHistoryBackRef = useRef(false);

  const dismissAnnouncement = useCallback(() => {
    setIsAnnouncementOpen(false);
    try {
      window.localStorage.setItem(
        DISMISSED_ANNOUNCEMENT_KEY,
        String(shop.announcement?.version || 1)
      );
    } catch {
      // Ignore storage errors
    }
  }, [shop.announcement?.version]);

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

  const loadStorefront = useCallback(async () => {
    setIsLoadingCatalog(true);
    setCatalogError("");
    try {
      const [shopOverview, menuCatalog] = await Promise.all([
        fetchShopOverview(),
        fetchMenuCatalog(),
      ]);
      setShop(shopOverview.shop);
      setActiveQueueCount(shopOverview.activeQueueCount);
      setDeliveryZones(shopOverview.deliveryZones);
      setCategories(menuCatalog.categories);
      setMenuItems(menuCatalog.menuItems);

      const ann = shopOverview.shop?.announcement;
      if (ann?.enabled && hasAnnouncementContent(ann.message)) {
        try {
          const dismissed = window.localStorage.getItem(
            DISMISSED_ANNOUNCEMENT_KEY
          );
          if (String(ann.version || 1) !== dismissed) {
            setIsAnnouncementOpen(true);
          }
        } catch {
          setIsAnnouncementOpen(true);
        }
      }
    } catch (err) {
      setCatalogError(
        err?.message || "ไม่สามารถโหลดข้อมูลร้านและเมนูได้ กรุณาลองใหม่อีกครั้ง"
      );
    } finally {
      setIsLoadingCatalog(false);
    }
  }, []);

  const loadMyOrders = useCallback(async () => {
    try {
      const ownedOrders = await getMyOrders();
      lastOrdersRefreshAtRef.current = Date.now();
      setMyOrders(ownedOrders);

      const latestToken = getLatestOrderToken();
      if (latestToken) {
        const matched = ownedOrders.find(
          (order) => order.trackingToken === latestToken
        );
        if (matched) {
          setLatestOrder(matched);
        } else {
          try {
            const fetchedLatest = await getOrderByToken(latestToken);
            setLatestOrder(fetchedLatest);
          } catch {
            setLatestOrder(ownedOrders[0] || null);
          }
        }
      } else {
        setLatestOrder(ownedOrders[0] || null);
      }
    } catch {
      // Keep previous orders list if request fails temporarily
    }
  }, []);

  const refreshOrderState = useCallback(async () => {
    const [shopResult] = await Promise.allSettled([
      fetchShopOverview(),
      loadMyOrders(),
    ]);

    if (shopResult.status === "fulfilled") {
      setShop(shopResult.value.shop);
      setActiveQueueCount(shopResult.value.activeQueueCount);
      setDeliveryZones(shopResult.value.deliveryZones);
    }
  }, [loadMyOrders]);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(VISITED_HOME_SESSION_KEY, "1");
    } catch {
      // Ignore storage errors
    }
    loadStorefront();
    loadMyOrders();
  }, [loadStorefront, loadMyOrders]);

  const hasOpenOverlay =
    Boolean(activeMenuItem) ||
    isCartOpen ||
    isCheckoutOpen ||
    (isAnnouncementOpen && Boolean(shop.announcement?.enabled)) ||
    activeTab === "orders";

  // Keep hardware / LINE in-app browser Back button closing overlays instead of exiting the site
  useEffect(() => {
    if (hasOpenOverlay) {
      if (!overlayHistoryPushedRef.current) {
        window.history.pushState(
          { ...(window.history.state || {}), luckyahomeOverlay: true },
          ""
        );
        overlayHistoryPushedRef.current = true;
      }
      return;
    }

    if (closingOverlayFromPopstateRef.current) {
      closingOverlayFromPopstateRef.current = false;
      return;
    }

    if (skipOverlayHistoryBackRef.current) {
      skipOverlayHistoryBackRef.current = false;
      overlayHistoryPushedRef.current = false;
      return;
    }

    if (overlayHistoryPushedRef.current) {
      overlayHistoryPushedRef.current = false;
      if (window.history.state?.luckyahomeOverlay) {
        window.history.back();
      }
    }
  }, [hasOpenOverlay]);

  useEffect(() => {
    const handlePopState = () => {
      if (!overlayHistoryPushedRef.current) return;
      overlayHistoryPushedRef.current = false;
      closingOverlayFromPopstateRef.current = true;

      setIsCheckoutOpen(false);
      setActiveMenuItem(null);
      setEditingCartItem(null);
      setIsCartOpen(false);
      setActiveTab("home");
      if (isAnnouncementOpen) {
        dismissAnnouncement();
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [isAnnouncementOpen, dismissAnnouncement]);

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
    if (
      tab === "orders" &&
      Date.now() - lastOrdersRefreshAtRef.current >= ORDERS_TAB_REFRESH_COOLDOWN_MS
    ) {
      refreshOrderState();
    }
    setActiveTab(tab);
  };

  const handleEditCartItem = (cartEntry) => {
    const targetMenu = menuItems.find(
      (item) => item.id === Number(cartEntry.menuItemId)
    );
    if (!targetMenu) return;
    setIsCartOpen(false);
    setEditingCartItem(cartEntry);
    setActiveMenuItem(targetMenu);
  };

  const handleProceedCheckout = async () => {
    if (isCheckingShopStatus) return;

    setIsCheckingShopStatus(true);
    setCheckoutNotice("");

    try {
      const overview = await fetchShopOverview();
      setShop(overview.shop);
      setActiveQueueCount(overview.activeQueueCount);
      setDeliveryZones(overview.deliveryZones);

      setActiveTab("home");
      setIsCartOpen(false);

      if (!overview.shop.isOpen) {
        setCheckoutNotice(
          "ขณะนี้ร้านเพิ่งปิดรับออเดอร์ชั่วคราว จึงยังไม่สามารถชำระเงินได้ครับ"
        );
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      setIsCheckoutOpen(true);
    } catch {
      setIsCartOpen(false);
      setCheckoutNotice(
        "ไม่สามารถตรวจสอบสถานะเปิด–ปิดร้านได้ กรุณาลองกดชำระเงินใหม่อีกครั้ง"
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setIsCheckingShopStatus(false);
    }
  };

  const handleSubmitOrder = async (checkoutForm) => {
    const createdOrder = await createOrder({
      ...checkoutForm,
      items: toOrderPayloadItems(),
    });

    clearCart();
    skipOverlayHistoryBackRef.current = true;
    overlayHistoryPushedRef.current = false;
    setIsCheckoutOpen(false);
    router.push(`/orders/${createdOrder.trackingToken}`);
  };

  return (
    <div className="min-h-screen bg-brand-cream pb-36 lg:pb-12">
      <ShopHeader
        shop={shop}
        activeQueueCount={activeQueueCount}
        isQueueLoading={isLoadingCatalog && activeQueueCount === null}
        cartCount={summary.totalQuantity}
        onOpenCart={() => {
          setActiveTab("home");
          setIsCartOpen(true);
        }}
        latestOrder={latestOrder}
        myOrders={myOrders}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        myOrdersCount={myOrders.length}
      />

      {/* Responsive Container: 1-column on mobile, 2-pane (Menu + Sticky Cart) on Desktop */}
      <main className="mx-auto max-w-6xl px-4 sm:px-6 lg:pt-6">
        {checkoutNotice && (
          <div
            role="alert"
            className="mt-4 mb-2 flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-brand-blush px-4 py-3 text-sm font-semibold text-brand-red lg:mt-0 lg:mb-5"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircleIcon className="h-5 w-5 shrink-0" />
              <span>{checkoutNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setCheckoutNotice("")}
              aria-label="ปิดข้อความแจ้งเตือน"
              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-brand-red/80 transition hover:bg-white/70 hover:text-brand-red"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>
        )}
        <div className="lg:grid lg:grid-cols-12 lg:items-start lg:gap-7">
          <div className="lg:col-span-8">
            {isLoadingCatalog ? (
              <section className="pt-4 pb-6 lg:pt-0">
                <div className="rounded-3xl border border-rose-200/70 bg-white p-8 text-center shadow-xs">
                  <p className="text-sm font-semibold text-stone-700">
                    กำลังโหลดเมนูอาหารและคิวปัจจุบัน...
                  </p>
                </div>
              </section>
            ) : catalogError ? (
              <section className="pt-4 pb-6 lg:pt-0">
                <div className="rounded-3xl border border-rose-200/70 bg-white p-8 text-center shadow-xs">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-blush text-brand-red">
                    <AlertCircleIcon className="h-6 w-6" />
                  </div>
                  <p className="mt-3 text-base font-bold text-stone-900">
                    โหลดข้อมูลเมนูไม่สำเร็จ
                  </p>
                  <p className="mt-1 text-sm text-stone-600">{catalogError}</p>
                  <button
                    type="button"
                    onClick={loadStorefront}
                    className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-brand-red px-5 py-2.5 text-sm font-bold text-white transition hover:bg-brand-red-dark"
                  >
                    <RefreshIcon className="h-4 w-4" />
                    ลองใหม่อีกครั้ง
                  </button>
                </div>
              </section>
            ) : (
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
            )}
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

      {isAnnouncementOpen && shop.announcement?.enabled && (
        <ShopAnnouncementModal
          shopName={shop.shopName}
          announcement={shop.announcement}
          onClose={dismissAnnouncement}
        />
      )}

      {isCheckoutOpen && (
        <CheckoutModal
          shop={shop}
          deliveryZones={deliveryZones}
          items={items}
          summary={summary}
          activeQueueCount={activeQueueCount ?? 0}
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
                <CloseIcon className="h-5 w-5" />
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
                      onClick={() => {
                        skipOverlayHistoryBackRef.current = true;
                        overlayHistoryPushedRef.current = false;
                        setActiveTab("home");
                      }}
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
                      <ChevronRightIcon className="h-4 w-4 shrink-0 text-stone-500" />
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
            <HomeIcon className="h-5 w-5" />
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
            <ClipboardListIcon className="h-5 w-5" />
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
