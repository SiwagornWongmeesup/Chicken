"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertCircle as AlertCircleIcon,
  ArrowLeft as ArrowLeftIcon,
  RefreshCw as RefreshIcon,
  SearchX as SearchNotFoundIcon,
} from "lucide-react";
import OrderStatusTracker from "@/components/customer/OrderStatusTracker";
import {
  getCachedMyOrders,
  getCachedOrderByToken,
  getMyOrders,
  getOrderByToken,
  isOrderFinalStatus,
} from "@/services/orderService";
import { DEFAULT_SHOP_SETTINGS, fetchShopOverview } from "@/services/shopService";

const ACTIVE_POLL_STATUSES = new Set(["pending", "preparing", "ready", "delivering"]);
const VISITED_HOME_SESSION_KEY = "luckyahome_visited_home_v1";

export default function OrderTrackingPage() {
  const router = useRouter();
  const params = useParams();
  const token = Array.isArray(params?.token) ? params.token[0] : params?.token;
  const directEntryGuardRef = useRef(false);

  const [order, setOrder] = useState(() => getCachedOrderByToken(token) || undefined);
  const [shop, setShop] = useState(DEFAULT_SHOP_SETTINGS);
  const [myOrders, setMyOrders] = useState(() => getCachedMyOrders() || []);
  const [loadError, setLoadError] = useState("");
  const [lastUpdatedAt, setLastUpdatedAt] = useState(() =>
    getCachedOrderByToken(token) ? new Date().toISOString() : null
  );

  const loadOrder = useCallback(async () => {
    if (!token) {
      setOrder(null);
      setLoadError("");
      return;
    }

    try {
      const fetchedOrder = await getOrderByToken(token);
      setOrder(fetchedOrder);
      setLoadError("");
      setLastUpdatedAt(new Date().toISOString());

      if (fetchedOrder) {
        setMyOrders((prev) => {
          const idx = prev.findIndex(
            (entry) => entry.trackingToken === fetchedOrder.trackingToken
          );
          if (idx < 0) return prev;
          const next = [...prev];
          next[idx] = fetchedOrder;
          return next;
        });
      }
    } catch (err) {
      setLoadError(
        err?.message || "ไม่สามารถโหลดข้อมูลออเดอร์ได้ กรุณาลองใหม่อีกครั้ง"
      );
      setOrder((prev) => (prev === undefined ? null : prev));
    }
  }, [token]);

  // Switch instantly from cache when tapping between orders; skip redundant GET for finalized orders
  useEffect(() => {
    const cached = getCachedOrderByToken(token);
    if (cached) {
      setOrder(cached);
      setLoadError("");
      setLastUpdatedAt(new Date().toISOString());

      if (isOrderFinalStatus(cached)) {
        return;
      }
    }

    loadOrder();
  }, [token, loadOrder]);

  // Load shop info & device order history ONCE on mount (1 batch request, not repeated per token switch)
  useEffect(() => {
    let isMounted = true;
    fetchShopOverview()
      .then((overview) => {
        if (isMounted) setShop(overview.shop);
      })
      .catch(() => {
        // Keep default shop settings (e.g. LINE OA link) if shop endpoint is temporarily unreachable
      });

    getMyOrders()
      .then((orders) => {
        if (isMounted) setMyOrders(orders);
      })
      .catch(() => {
        // Non-critical: switcher stays hidden if list fails to load
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // If opened directly from LINE / external link (no Home page in session history),
  // redirect Back button to Home instead of exiting the LINE in-app browser
  useEffect(() => {
    let visitedHome = false;
    try {
      visitedHome = window.sessionStorage.getItem(VISITED_HOME_SESSION_KEY) === "1";
    } catch {
      visitedHome = false;
    }

    if (visitedHome) return undefined;

    if (!directEntryGuardRef.current) {
      window.history.pushState(
        { ...(window.history.state || {}), luckyahomeOrderGuard: true },
        ""
      );
      directEntryGuardRef.current = true;
    }

    const handlePopState = () => {
      if (!directEntryGuardRef.current) return;
      directEntryGuardRef.current = false;
      router.replace("/");
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [router]);

  // Auto-refresh status every 15 seconds while the order is still in progress and tab is visible
  useEffect(() => {
    if (!order || !ACTIVE_POLL_STATUSES.has(order.status)) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadOrder();
      }
    }, 15000);
    return () => window.clearInterval(timer);
  }, [order, loadOrder]);

  if (order === undefined) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-brand-cream p-6">
        <p className="text-sm font-medium text-stone-600">กำลังโหลดข้อมูลออเดอร์...</p>
      </main>
    );
  }

  if (!order && loadError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-brand-cream p-6">
        <div className="w-full max-w-md rounded-3xl border border-rose-100 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-blush text-brand-red">
            <AlertCircleIcon className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-stone-900">
            ไม่สามารถโหลดข้อมูลออเดอร์ได้
          </h1>
          <p className="mt-1.5 text-sm text-stone-600">{loadError}</p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={loadOrder}
              className="inline-flex items-center gap-1.5 rounded-full bg-brand-red px-5 py-3 text-sm font-bold text-white transition hover:bg-brand-red-dark"
            >
              <RefreshIcon className="h-4 w-4" />
              ลองใหม่อีกครั้ง
            </button>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-5 py-3 text-sm font-bold text-stone-800 transition hover:bg-stone-50"
            >
              <ArrowLeftIcon className="h-4 w-4" />
              กลับหน้าสั่งอาหาร
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (!order) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-brand-cream p-6">
        <div className="w-full max-w-md rounded-3xl border border-rose-100 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-blush text-brand-red">
            <SearchNotFoundIcon className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-stone-900">ไม่พบข้อมูลออเดอร์</h1>
          <p className="mt-1.5 text-sm text-stone-600">
            ลิงก์ติดตามออเดอร์นี้อาจไม่ถูกต้องหรือไม่มีอยู่ในระบบ
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-brand-red px-6 py-3 text-sm font-bold text-white transition hover:bg-brand-red-dark"
          >
            <ArrowLeftIcon className="h-4 w-4" />
            กลับไปหน้าสั่งอาหาร
          </Link>
        </div>
      </main>
    );
  }

  return (
    <OrderStatusTracker
      order={order}
      shop={shop}
      myOrders={myOrders}
      lastUpdatedAt={lastUpdatedAt}
      onRefresh={loadOrder}
    />
  );
}
