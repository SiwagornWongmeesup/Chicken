"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle as AlertCircleIcon,
  ArrowUpDown as SortIcon,
  Bike as DeliveryIcon,
  Calendar as CalendarIcon,
  Check as CheckIcon,
  CheckCircle2 as CheckCircleIcon,
  ChefHat as ChefHatIcon,
  ChevronDown as ChevronDownIcon,
  ClipboardList as OrdersIcon,
  Clock as ClockIcon,
  ExternalLink as ExternalLinkIcon,
  Image as SlipImageIcon,
  Loader2 as LoadingSpinnerIcon,
  MapPin as MapPinIcon,
  MessageSquareText as NoteIcon,
  PackageCheck as PackageCheckIcon,
  Phone as PhoneIcon,
  RefreshCw as RefreshIcon,
  Search as SearchIcon,
  Star as StarIcon,
  UtensilsCrossed as MenuFallbackIcon,
  X as CloseIcon,
  XCircle as CancelIcon,
} from "lucide-react";
import {
  fetchAdminOrders,
  getCachedAdminOrders,
  getTodayDateTH,
  isAdminOrdersCacheFresh,
  updateAdminOrderStatus,
} from "@/services/adminOrderService";
import { notifyAdminSidebarBadges } from "@/services/adminSidebarService";
import { formatQueueCode } from "@/services/orderService";
import {
  formatSelectedOptionsSummary,
  ORDER_STATUS_META,
} from "@/services/shopService";

const AUTO_REFRESH_MS = 15000;
const MOUNT_REVALIDATE_SKIP_MS = 3000;

const EMPTY_STATUS_COUNTS = {
  all: 0,
  pending: 0,
  preparing: 0,
  ready: 0,
  delivering: 0,
  completed: 0,
  cancelled: 0,
};

const STATUS_FILTERS = [
  { key: "all", label: "ทั้งหมด" },
  { key: "pending", label: "รอตรวจสลิป" },
  { key: "preparing", label: "กำลังทำ" },
  { key: "ready", label: "ทำเสร็จ" },
  { key: "delivering", label: "กำลังจัดส่ง" },
  { key: "completed", label: "ส่งสำเร็จ" },
  { key: "cancelled", label: "ยกเลิก" },
];

const STATUS_DOT_CLASS = {
  pending: "bg-amber-500",
  preparing: "bg-brand-red",
  ready: "bg-stone-700",
  delivering: "bg-emerald-600",
  completed: "bg-emerald-600",
  cancelled: "bg-stone-400",
};

const NEXT_ACTION_BY_STATUS = {
  pending: {
    nextStatus: "preparing",
    label: "ยืนยันสลิป & เริ่มทำ",
    icon: ChefHatIcon,
    buttonClass:
      "bg-brand-red text-white hover:bg-brand-red-dark focus-visible:ring-brand-red",
  },
  preparing: {
    nextStatus: "ready",
    label: "ทำอาหารเสร็จแล้ว",
    icon: PackageCheckIcon,
    buttonClass:
      "bg-brand-red text-white hover:bg-brand-red-dark focus-visible:ring-brand-red",
  },
  ready: {
    nextStatus: "delivering",
    label: "เริ่มจัดส่งออเดอร์",
    icon: DeliveryIcon,
    buttonClass:
      "bg-brand-red text-white hover:bg-brand-red-dark focus-visible:ring-brand-red",
  },
  delivering: {
    nextStatus: "completed",
    label: "ยืนยันส่งสำเร็จ",
    icon: CheckCircleIcon,
    buttonClass:
      "bg-brand-red text-white hover:bg-brand-red-dark focus-visible:ring-brand-red",
  },
};

const STATUS_WORKFLOW_PRIORITY = {
  pending: 1,
  preparing: 2,
  ready: 3,
  delivering: 4,
  completed: 5,
  cancelled: 6,
};

const SORT_OPTIONS = [
  { value: "queue_asc", label: "คิวเก่า → ใหม่ (#001 → ...)" },
  { value: "queue_desc", label: "คิวใหม่ → เก่า (ล่าสุดขึ้นก่อน)" },
  { value: "workflow", label: "ตามลำดับงานครัว" },
];

const QUICK_CANCEL_REASONS = [
  "สลิปไม่ถูกต้องหรือไม่สามารถตรวจสอบยอดโอนได้",
  "ยอดโอนไม่ตรงกับราคาออเดอร์",
  "วัตถุดิบหรือเมนูบางรายการหมดชั่วคราว",
  "ไม่สามารถติดต่อลูกค้าหรือจัดส่งตามที่อยู่ได้",
  "ลูกค้าแจ้งขอยกเลิกออเดอร์",
];

function formatPriceTHB(amount) {
  return `฿${Number(amount || 0).toLocaleString("th-TH")}`;
}

function formatTimeTH(isoString) {
  if (!isoString) return "-";
  try {
    return (
      new Intl.DateTimeFormat("th-TH", {
        timeZone: "Asia/Bangkok",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(isoString)) + " น."
    );
  } catch {
    return "-";
  }
}

export default function AdminOrdersBoard() {
  const todayDate = getTodayDateTH();
  const initialCache = getCachedAdminOrders(todayDate);

  const [selectedDate, setSelectedDate] = useState(todayDate);
  const [activeStatus, setActiveStatus] = useState("all");
  const [sortBy, setSortBy] = useState("queue_asc");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");

  const [orders, setOrders] = useState(() => initialCache?.data.orders || []);
  const [counts, setCounts] = useState(
    () => initialCache?.data.counts || EMPTY_STATUS_COUNTS
  );
  const [activeQueueCount, setActiveQueueCount] = useState(
    () => initialCache?.data.activeQueueCount || 0
  );

  const [loading, setLoading] = useState(() => !initialCache);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [feedbackNotice, setFeedbackNotice] = useState("");
  const [lastUpdatedAt, setLastUpdatedAt] = useState(() =>
    initialCache ? new Date(initialCache.updatedAt) : null
  );

  const [updatingOrderId, setUpdatingOrderId] = useState(null);
  const [expandedOrderIds, setExpandedOrderIds] = useState(() => new Set());
  const [slipModalOrder, setSlipModalOrder] = useState(null);
  const [readyChecklistOrder, setReadyChecklistOrder] = useState(null);
  const [checkedItemIds, setCheckedItemIds] = useState(() => new Set());
  const [cancelModalOrder, setCancelModalOrder] = useState(null);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelError, setCancelError] = useState("");

  const requestSeqRef = useRef(0);

  const loadOrders = useCallback(
    async ({ silent = false } = {}) => {
      const seq = ++requestSeqRef.current;

      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        // Fetch all statuses for the selected day in a single call; tab & search filtering run in-memory (0ms, 0 extra API calls)
        const data = await fetchAdminOrders({
          date: selectedDate,
          status: "all",
        });

        if (seq !== requestSeqRef.current) return;

        setOrders(data.orders);
        setCounts(data.counts);
        setActiveQueueCount(data.activeQueueCount);
        setErrorMessage("");
        setLastUpdatedAt(new Date());

        if (selectedDate === getTodayDateTH()) {
          notifyAdminSidebarBadges({
            activeOrdersCount: Number(data.activeQueueCount) || 0,
          });
        }
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        setErrorMessage(
          err?.message || "ไม่สามารถโหลดรายการออเดอร์ได้ กรุณาลองใหม่อีกครั้ง"
        );
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [selectedDate]
  );

  const filteredOrders = useMemo(() => {
    const keyword = appliedSearch.toLowerCase();

    const matched = orders.filter((order) => {
      if (activeStatus !== "all" && order.status !== activeStatus) {
        return false;
      }

      if (!keyword) return true;

      const queueCode = formatQueueCode(order.queueNumber);
      const rawQueue = String(order.queueNumber);
      return (
        queueCode.includes(keyword) ||
        rawQueue.includes(keyword) ||
        `#${queueCode}`.includes(keyword) ||
        (order.customerName || "").toLowerCase().includes(keyword) ||
        (order.customerPhone || "").toLowerCase().includes(keyword) ||
        (order.deliveryAddress || "").toLowerCase().includes(keyword)
      );
    });

    return matched.sort((a, b) => {
      if (sortBy === "queue_desc") {
        return b.queueNumber - a.queueNumber || b.id - a.id;
      }

      if (sortBy === "workflow") {
        const priorityDiff =
          (STATUS_WORKFLOW_PRIORITY[a.status] ?? 99) -
          (STATUS_WORKFLOW_PRIORITY[b.status] ?? 99);
        if (priorityDiff !== 0) return priorityDiff;
      }

      return a.queueNumber - b.queueNumber || a.id - b.id;
    });
  }, [orders, activeStatus, appliedSearch, sortBy]);

  function handleSearchSubmit(event) {
    event.preventDefault();
    setAppliedSearch(searchInput.trim());
  }

  function handleClearSearch() {
    setSearchInput("");
    if (appliedSearch !== "") {
      setAppliedSearch("");
    }
  }

  function toggleOrderItems(orderId) {
    setExpandedOrderIds((prev) => {
      const next = new Set(prev);
      if (next.has(orderId)) {
        next.delete(orderId);
      } else {
        next.add(orderId);
      }
      return next;
    });
  }

  useEffect(() => {
    const cached = getCachedAdminOrders(selectedDate);
    if (cached) {
      setOrders(cached.data.orders);
      setCounts(cached.data.counts);
      setActiveQueueCount(cached.data.activeQueueCount);
      setLastUpdatedAt(new Date(cached.updatedAt));
      setErrorMessage("");
      setLoading(false);

      // If data was just prefetched moments ago, skip an immediate duplicate GET
      if (!isAdminOrdersCacheFresh(cached, MOUNT_REVALIDATE_SKIP_MS)) {
        loadOrders({ silent: true });
      }
      return;
    }

    loadOrders({ silent: false });
  }, [selectedDate, loadOrders]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        loadOrders({ silent: true });
      }
    }, AUTO_REFRESH_MS);

    return () => clearInterval(interval);
  }, [loadOrders]);

  useEffect(() => {
    if (!slipModalOrder && !cancelModalOrder && !readyChecklistOrder) {
      return undefined;
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setSlipModalOrder(null);
        setCancelModalOrder(null);
        setReadyChecklistOrder(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [slipModalOrder, cancelModalOrder, readyChecklistOrder]);

  function openReadyChecklistModal(order) {
    setReadyChecklistOrder(order);
    setCheckedItemIds(new Set());
  }

  function toggleChecklistItem(itemId) {
    setCheckedItemIds((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) {
        next.delete(itemId);
      } else {
        next.add(itemId);
      }
      return next;
    });
  }

  useEffect(() => {
    if (!feedbackNotice) return undefined;
    const timer = setTimeout(() => setFeedbackNotice(""), 4000);
    return () => clearTimeout(timer);
  }, [feedbackNotice]);

  async function handleStatusTransition(order, nextStatus, reason = "") {
    if (updatingOrderId !== null) return;

    setUpdatingOrderId(order.id);
    setErrorMessage("");

    try {
      const updated = await updateAdminOrderStatus({
        orderId: order.id,
        status: nextStatus,
        cancelReason: reason,
      });

      const statusLabel =
        ORDER_STATUS_META[updated.status]?.shortLabel || updated.status;
      setFeedbackNotice(
        `อัปเดตคิว #${formatQueueCode(updated.queueNumber)} เป็น "${statusLabel}" เรียบร้อยแล้ว`
      );

      if (slipModalOrder?.id === order.id) {
        setSlipModalOrder(null);
      }
      if (readyChecklistOrder?.id === order.id) {
        setReadyChecklistOrder(null);
        setCheckedItemIds(new Set());
      }
      if (cancelModalOrder?.id === order.id) {
        setCancelModalOrder(null);
        setCancelReason("");
        setCancelError("");
      }

      await loadOrders({ silent: true });
    } catch (err) {
      const message =
        err?.message || "ไม่สามารถเปลี่ยนสถานะออเดอร์ได้ กรุณาลองใหม่อีกครั้ง";
      if (cancelModalOrder?.id === order.id) {
        setCancelError(message);
      } else {
        setErrorMessage(message);
      }
      if (err?.status === 409) {
        await loadOrders({ silent: true });
      }
    } finally {
      setUpdatingOrderId(null);
    }
  }

  function openCancelModal(order) {
    setCancelModalOrder(order);
    setCancelReason("");
    setCancelError("");
  }

  async function handleConfirmCancel(event) {
    event.preventDefault();
    if (!cancelModalOrder) return;

    const trimmed = cancelReason.trim();
    if (!trimmed) {
      setCancelError("กรุณาระบุเหตุผลในการยกเลิกออเดอร์ก่อนยืนยัน");
      return;
    }

    await handleStatusTransition(cancelModalOrder, "cancelled", trimmed);
  }

  return (
    <section className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl">
            รายการออเดอร์
          </h1>
          <p className="mt-1.5 text-base text-stone-600">
            ตรวจสลิปโอนเงิน จัดการคิวหน้าเตา และอัปเดตสถานะจัดส่งแบบเรียลไทม์
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 rounded-2xl border border-brand-sand bg-white px-3.5 py-2 text-sm text-stone-600 shadow-xs">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span>
              {lastUpdatedAt
                ? `อัปเดตล่าสุด ${formatTimeTH(lastUpdatedAt.toISOString())}`
                : "กำลังซิงก์ข้อมูล..."}
            </span>
          </div>

          <button
            type="button"
            onClick={() => loadOrders({ silent: true })}
            disabled={refreshing || loading}
            className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-brand-sand bg-white px-4 py-2 text-sm font-semibold text-stone-700 shadow-xs transition hover:border-brand-red/40 hover:bg-brand-blush/50 hover:text-brand-red disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshIcon
              className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
            />
            <span>รีเฟรช</span>
          </button>
        </div>
      </div>

      {/* Restrained neutral status filter strip (in-memory filter, 0 extra API calls) */}
      <div
        role="tablist"
        aria-label="กรองตามสถานะออเดอร์"
        className="rounded-2xl border border-brand-sand bg-white p-1.5 shadow-xs"
      >
        <div className="grid grid-cols-2 gap-1 sm:grid-cols-4 lg:grid-cols-7">
          {STATUS_FILTERS.map((item) => {
            const isSelected = activeStatus === item.key;
            const itemCount = counts[item.key] ?? 0;
            const showAlertDot =
              item.key === "pending" && itemCount > 0 && !isSelected;

            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveStatus(item.key)}
                className={`flex cursor-pointer flex-col justify-between rounded-xl px-3.5 py-2.5 text-left transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/40 ${
                  isSelected
                    ? "bg-brand-red text-white shadow-xs"
                    : "bg-transparent text-stone-600 hover:bg-brand-cream hover:text-stone-900"
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-medium sm:text-[13px]">
                    {item.label}
                  </span>
                  {showAlertDot && (
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-full bg-brand-red"
                    />
                  )}
                </div>

                <div className="mt-1.5 flex items-baseline justify-between gap-1">
                  <span
                    className={`text-2xl font-semibold leading-none tabular-nums ${
                      isSelected
                        ? "text-white"
                        : itemCount > 0
                          ? "text-stone-900"
                          : "text-stone-400"
                    }`}
                  >
                    {itemCount}
                  </span>

                  {item.key === "all" && (
                    <span
                      className={`text-[11px] font-medium tabular-nums ${
                        isSelected ? "text-rose-100" : "text-stone-500"
                      }`}
                    >
                      รอทำ {activeQueueCount}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Date & Search toolbar */}
      <div className="rounded-2xl border border-brand-sand bg-white p-3 shadow-xs sm:p-3.5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          {/* Date filter */}
          <div className="flex items-center gap-2">
            <label className="relative flex items-center">
              <CalendarIcon className="pointer-events-none absolute left-3.5 h-4 w-4 text-stone-400" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value || todayDate)}
                aria-label="เลือกวันที่ออเดอร์"
                className="rounded-2xl border border-stone-200 bg-brand-cream/40 py-2.5 pl-10 pr-3.5 text-sm font-medium text-stone-800 outline-none transition focus:border-brand-red focus:bg-white"
              />
            </label>

            {selectedDate !== todayDate && (
              <button
                type="button"
                onClick={() => setSelectedDate(todayDate)}
                className="cursor-pointer rounded-2xl bg-brand-blush px-3.5 py-2.5 text-sm font-semibold text-brand-red transition hover:bg-rose-100"
              >
                วันนี้
              </button>
            )}
          </div>

          {/* Search form (explicit submit, client-side filter) */}
          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-1 items-center gap-2"
          >
            <div className="relative flex-1">
              <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="ค้นหาเลขคิว (เช่น 001), ชื่อลูกค้า, เบอร์โทร หรือที่อยู่..."
                className="w-full rounded-2xl border border-stone-200 bg-brand-cream/40 py-2.5 pl-10 pr-10 text-sm text-stone-800 outline-none transition placeholder:text-stone-400 focus:border-brand-red focus:bg-white"
              />
              {(searchInput || appliedSearch) && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  aria-label="ล้างคำค้นหา"
                  className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
                >
                  <CloseIcon className="h-4 w-4" />
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-2xl bg-brand-red px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-red-dark disabled:cursor-not-allowed disabled:opacity-60"
            >
              <SearchIcon className="h-4 w-4" />
              <span>ค้นหา</span>
            </button>
          </form>

          {/* Sort selector (in-memory, 0 extra API calls) */}
          <label className="relative flex items-center">
            <SortIcon className="pointer-events-none absolute left-3.5 h-4 w-4 text-stone-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="เรียงลำดับรายการออเดอร์"
              className="w-full cursor-pointer rounded-2xl border border-stone-200 bg-brand-cream/40 py-2.5 pl-10 pr-8 text-sm font-medium text-stone-800 outline-none transition focus:border-brand-red focus:bg-white md:w-auto"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Feedback & Error alerts */}
      {feedbackNotice && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
        >
          <CheckCircleIcon className="h-5 w-5 shrink-0 text-emerald-600" />
          <span>{feedbackNotice}</span>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-brand-blush px-4 py-3 text-sm font-medium text-brand-red"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircleIcon className="h-5 w-5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => loadOrders({ silent: false })}
            className="cursor-pointer rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-brand-red shadow-xs hover:bg-rose-50"
          >
            ลองใหม่
          </button>
        </div>
      )}

      {/* Orders list */}
      {loading ? (
        <div
          aria-busy="true"
          aria-label="กำลังโหลดรายการออเดอร์"
          className="grid grid-cols-1 gap-4 xl:grid-cols-2"
        >
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="animate-pulse divide-y divide-brand-sand rounded-2xl border border-brand-sand bg-white"
            >
              <div className="flex items-center justify-between p-5">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-16 rounded-xl bg-stone-200" />
                  <div className="space-y-2">
                    <div className="h-4 w-28 rounded bg-stone-200" />
                    <div className="h-4 w-36 rounded bg-stone-100" />
                  </div>
                </div>
                <div className="h-6 w-16 rounded bg-stone-200" />
              </div>
              <div className="space-y-2 p-5">
                <div className="h-3.5 w-40 rounded bg-stone-100" />
                <div className="h-3.5 w-3/4 rounded bg-stone-100" />
              </div>
              <div className="space-y-3 p-5">
                <div className="h-11 w-full rounded-xl bg-stone-100" />
                <div className="h-10 w-full rounded-xl bg-stone-200" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-white/80 px-6 py-14 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-cream text-stone-500">
            <OrdersIcon className="h-6 w-6" />
          </div>
          <h2 className="mt-3.5 text-base font-semibold text-stone-900">
            ยังไม่มีออเดอร์ในเงื่อนไขนี้
          </h2>
          <p className="mt-1 max-w-md text-sm text-stone-500">
            {appliedSearch
              ? `ไม่พบออเดอร์ที่ตรงกับ "${appliedSearch}" ในวันที่ ${selectedDate}`
              : `ยังไม่มีออเดอร์ในสถานะนี้ของวันที่ ${selectedDate} เมื่อลูกค้าสั่งเข้ามา รายการจะอัปเดตให้อัตโนมัติ`}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
          {filteredOrders.map((order) => {
            const statusMeta = ORDER_STATUS_META[order.status] || {
              shortLabel: order.status,
            };
            const dotClass = STATUS_DOT_CLASS[order.status] || "bg-stone-400";
            const nextAction = NEXT_ACTION_BY_STATUS[order.status] || null;
            const NextActionIcon = nextAction?.icon || null;
            const canCancel = order.allowedNextStatuses?.includes("cancelled");
            const isUpdating = updatingOrderId === order.id;
            const isExpanded = expandedOrderIds.has(order.id);
            const totalItemCount = order.items.reduce(
              (sum, item) => sum + item.quantity,
              0
            );
            const itemsPanelId = `order-items-panel-${order.id}`;

            return (
              <article
                key={order.id}
                className={`flex flex-col justify-between divide-y divide-brand-sand rounded-2xl border bg-white shadow-xs transition ${
                  order.status === "pending"
                    ? "border-brand-red/35"
                    : order.status === "cancelled"
                      ? "border-stone-200 opacity-80"
                      : "border-brand-sand"
                }`}
              >
                {/* Ticket header */}
                <div className="flex flex-wrap items-start justify-between gap-3 p-4 sm:p-5">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-12 min-w-16 flex-col items-center justify-center rounded-xl px-2.5 tabular-nums ${
                        order.status === "pending"
                          ? "bg-brand-red text-white"
                          : "bg-brand-blush text-brand-red"
                      }`}
                    >
                      <span
                        className={`text-[10px] font-medium ${
                          order.status === "pending"
                            ? "text-white/80"
                            : "text-brand-red/75"
                        }`}
                      >
                        คิว
                      </span>
                      <span className="text-lg font-bold leading-none">
                        #{formatQueueCode(order.queueNumber)}
                      </span>
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-800">
                          <span
                            aria-hidden="true"
                            className={`h-1.5 w-1.5 rounded-full ${dotClass}`}
                          />
                          {statusMeta.shortLabel}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-stone-500 tabular-nums">
                          <ClockIcon className="h-3.5 w-3.5" />
                          {formatTimeTH(order.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 text-base font-semibold text-stone-900">
                        {order.customerName}
                      </p>
                    </div>
                  </div>

                  <div className="text-right tabular-nums">
                    <p className="text-xl font-bold text-stone-900">
                      {formatPriceTHB(order.totalAmount)}
                    </p>
                    <p className="text-xs text-stone-500">
                      {order.deliveryFee > 0
                        ? `อาหาร ${formatPriceTHB(order.subtotalAmount)} + ส่ง ${formatPriceTHB(order.deliveryFee)}`
                        : "ส่งฟรี"}
                    </p>
                  </div>
                </div>

                {/* Customer contact & delivery info (flat section, no nested card) */}
                <div className="space-y-2 bg-brand-cream/40 px-4 py-3.5 text-sm text-stone-700 sm:px-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <a
                      href={`tel:${order.customerPhone}`}
                      className="inline-flex items-center gap-1.5 font-medium text-stone-900 tabular-nums hover:text-brand-red"
                    >
                      <PhoneIcon className="h-3.5 w-3.5 text-stone-400" />
                      <span>{order.customerPhone}</span>
                    </a>

                    <Link
                      href={`/orders/${order.trackingToken}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 text-xs font-medium text-stone-500 transition hover:text-brand-red"
                    >
                      <span>หน้าติดตามลูกค้า</span>
                      <ExternalLinkIcon className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  <div className="flex items-start gap-2 text-stone-700">
                    <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" />
                    <p className="leading-relaxed">{order.deliveryAddress}</p>
                  </div>

                  {order.customerNote && (
                    <div className="flex items-start gap-2 pt-1 text-amber-900">
                      <NoteIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                      <p className="text-xs font-medium leading-relaxed sm:text-sm">
                        หมายเหตุ: {order.customerNote}
                      </p>
                    </div>
                  )}
                </div>

                {/* Collapsible ordered items dropdown */}
                <div className="px-4 py-3 sm:px-5">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    aria-controls={itemsPanelId}
                    onClick={() => toggleOrderItems(order.id)}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-left transition hover:bg-brand-cream/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/40"
                  >
                    <span className="text-sm font-semibold text-stone-800 tabular-nums">
                      รายการอาหาร ({totalItemCount} ชิ้น)
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-stone-500">
                      <span>{isExpanded ? "ซ่อนรายการ" : "ดูรายการ"}</span>
                      <ChevronDownIcon
                        className={`h-4 w-4 transition-transform duration-150 ${
                          isExpanded ? "rotate-180 text-brand-red" : ""
                        }`}
                      />
                    </span>
                  </button>

                  {isExpanded && (
                    <ul
                      id={itemsPanelId}
                      className="mt-2.5 divide-y divide-brand-sand/80 border-t border-brand-sand/80 pt-2.5"
                    >
                      {order.items.map((item) => {
                        const addonsText = formatSelectedOptionsSummary(
                          item.addonsSnapshot
                        );

                        return (
                          <li
                            key={item.id}
                            className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0"
                          >
                            {item.menuImageUrl ? (
                              <img
                                src={item.menuImageUrl}
                                alt={item.itemNameSnapshot}
                                className="h-11 w-11 shrink-0 rounded-lg border border-brand-sand object-cover"
                              />
                            ) : (
                              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-cream text-stone-400">
                                <MenuFallbackIcon className="h-4 w-4" />
                              </div>
                            )}

                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-sm font-semibold text-stone-900">
                                  <span className="mr-1.5 inline-flex items-center rounded bg-brand-cream px-1.5 py-0.5 text-xs font-bold text-brand-red tabular-nums">
                                    x{item.quantity}
                                  </span>
                                  {item.itemNameSnapshot}
                                </p>
                                <span className="shrink-0 text-sm font-medium text-stone-700 tabular-nums">
                                  {formatPriceTHB(item.lineTotal)}
                                </span>
                              </div>

                              {addonsText && (
                                <p className="mt-0.5 text-xs leading-relaxed text-stone-500">
                                  + {addonsText}
                                </p>
                              )}

                              {item.itemNote && (
                                <p className="mt-0.5 text-xs font-medium text-amber-800">
                                  โน้ต: {item.itemNote}
                                </p>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {order.status === "cancelled" && order.cancelReason && (
                    <p className="mt-2.5 rounded-xl bg-brand-blush/60 px-3 py-2 text-xs text-brand-red sm:text-sm">
                      <span className="font-semibold">เหตุผลที่ยกเลิก: </span>
                      <span>{order.cancelReason}</span>
                    </p>
                  )}

                  {order.review && (
                    <div className="mt-2.5 rounded-xl bg-brand-cream/80 px-3 py-2 text-xs text-stone-700 sm:text-sm">
                      <div className="flex items-center gap-1.5 font-semibold text-stone-900">
                        <StarIcon className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                        <span className="tabular-nums">
                          รีวิวลูกค้า {order.review.rating}/5 ดาว
                        </span>
                      </div>
                      {order.review.comment && (
                        <p className="mt-1 text-stone-600">
                          “{order.review.comment}”
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Action footer */}
                <div className="flex flex-wrap items-center gap-2 px-4 py-3.5 sm:px-5">
                  <button
                    type="button"
                    onClick={() => setSlipModalOrder(order)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm font-medium text-stone-700 transition hover:border-stone-300 hover:bg-brand-cream hover:text-stone-900"
                  >
                    <SlipImageIcon className="h-4 w-4 text-stone-500" />
                    <span>ดูสลิป</span>
                  </button>

                  {nextAction && (
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => {
                        if (
                          order.status === "preparing" &&
                          nextAction.nextStatus === "ready"
                        ) {
                          openReadyChecklistModal(order);
                          return;
                        }
                        handleStatusTransition(order, nextAction.nextStatus);
                      }}
                      className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold shadow-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${nextAction.buttonClass}`}
                    >
                      {isUpdating ? (
                        <LoadingSpinnerIcon className="h-4 w-4 animate-spin" />
                      ) : (
                        NextActionIcon && <NextActionIcon className="h-4 w-4" />
                      )}
                      <span>{nextAction.label}</span>
                    </button>
                  )}

                  {canCancel && (
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => openCancelModal(order)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl px-3 py-2 text-sm font-medium text-stone-500 transition hover:bg-brand-blush/70 hover:text-brand-red disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <CancelIcon className="h-4 w-4" />
                      <span>ยกเลิก</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Slip preview modal */}
      {slipModalOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ตรวจสอบสลิปโอนเงิน"
          onClick={() => setSlipModalOrder(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/70 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-brand-sand px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-stone-900">
                  สลิปโอนเงิน คิว #{formatQueueCode(slipModalOrder.queueNumber)}
                </h2>
                <p className="text-sm text-stone-600">
                  คุณ{slipModalOrder.customerName} · ยอดที่ต้องโอน{" "}
                  <span className="font-bold text-brand-red">
                    {formatPriceTHB(slipModalOrder.totalAmount)}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSlipModalOrder(null)}
                aria-label="ปิดหน้าต่างสลิป"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-stone-100 text-stone-600 transition hover:bg-stone-200"
              >
                <CloseIcon className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto bg-stone-100 p-4">
              {slipModalOrder.slipImageUrl ? (
                <img
                  src={slipModalOrder.slipImageUrl}
                  alt={`สลิปโอนเงินคิว ${formatQueueCode(slipModalOrder.queueNumber)}`}
                  className="mx-auto max-h-[62vh] w-auto rounded-2xl border border-stone-200 bg-white object-contain shadow-sm"
                />
              ) : (
                <div className="py-16 text-center text-sm text-stone-500">
                  ไม่พบรูปสลิปโอนเงิน
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-brand-sand bg-white px-5 py-4">
              {slipModalOrder.status === "pending" && (
                <>
                  <button
                    type="button"
                    disabled={updatingOrderId === slipModalOrder.id}
                    onClick={() => {
                      const target = slipModalOrder;
                      setSlipModalOrder(null);
                      openCancelModal(target);
                    }}
                    className="cursor-pointer rounded-2xl border border-rose-200 bg-brand-blush/60 px-4 py-2.5 text-sm font-semibold text-brand-red transition hover:bg-brand-blush"
                  >
                    สลิปไม่ถูกต้อง / ยกเลิก
                  </button>
                  <button
                    type="button"
                    disabled={updatingOrderId === slipModalOrder.id}
                    onClick={() =>
                      handleStatusTransition(slipModalOrder, "preparing")
                    }
                    className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-brand-red px-5 py-2.5 text-sm font-bold text-white transition hover:bg-brand-red-dark disabled:opacity-60"
                  >
                    {updatingOrderId === slipModalOrder.id ? (
                      <LoadingSpinnerIcon className="h-4 w-4 animate-spin" />
                    ) : (
                      <ChefHatIcon className="h-4 w-4" />
                    )}
                    <span>สลิปถูกต้อง & เริ่มทำ</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setSlipModalOrder(null)}
                className="cursor-pointer rounded-2xl border border-stone-200 px-4 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50"
              >
                ปิด
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Kitchen packing checklist modal (preparing -> ready) */}
      {readyChecklistOrder && (() => {
        const checklistItems = Array.isArray(readyChecklistOrder.items)
          ? readyChecklistOrder.items
          : [];
        const totalRows = checklistItems.length;
        const checkedCount = checklistItems.filter((item) =>
          checkedItemIds.has(item.id)
        ).length;
        const remainingCount = Math.max(0, totalRows - checkedCount);
        const allChecked = totalRows === 0 || checkedCount === totalRows;
        const progressPercent =
          totalRows > 0 ? Math.round((checkedCount / totalRows) * 100) : 100;
        const isConfirmingReady = updatingOrderId === readyChecklistOrder.id;

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ready-checklist-title"
            onClick={() => {
              if (!isConfirmingReady) setReadyChecklistOrder(null);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/70 p-4 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl bg-white shadow-2xl"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-3 border-b border-brand-sand px-5 py-4">
                <div>
                  <h2
                    id="ready-checklist-title"
                    className="text-lg font-bold text-stone-900"
                  >
                    เช็กรายการก่อนทำเสร็จ · คิว #
                    {formatQueueCode(readyChecklistOrder.queueNumber)}
                  </h2>
                  <p className="mt-0.5 text-sm text-stone-600">
                    คุณ{readyChecklistOrder.customerName} · ติ๊กครบทุกเมนูและซอสก่อนส่งต่อ
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isConfirmingReady}
                  onClick={() => setReadyChecklistOrder(null)}
                  aria-label="ปิดหน้าต่างเช็กรายการอาหาร"
                  className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-stone-100 text-stone-600 transition hover:bg-stone-200 disabled:opacity-50"
                >
                  <CloseIcon className="h-5 w-5" />
                </button>
              </div>

              {/* Progress strip */}
              <div className="border-b border-brand-sand bg-brand-cream/60 px-5 py-3">
                <div className="flex items-center justify-between text-xs font-semibold sm:text-sm">
                  <span
                    className={
                      allChecked ? "text-emerald-700" : "text-stone-700"
                    }
                  >
                    {allChecked
                      ? "เช็กครบทุกรายการแล้ว พร้อมยืนยัน!"
                      : `เหลืออีก ${remainingCount} รายการที่ต้องเช็ก`}
                  </span>
                  <span className="tabular-nums text-stone-600">
                    {checkedCount} / {totalRows} รายการ
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-stone-200">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${
                      allChecked ? "bg-emerald-600" : "bg-brand-red"
                    }`}
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>

              {/* Checklist body */}
              <div className="flex-1 space-y-2.5 overflow-y-auto p-4 sm:p-5">
                {readyChecklistOrder.customerNote && (
                  <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900 sm:text-sm">
                    <NoteIcon className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <p>
                      <span className="font-bold">หมายเหตุจากลูกค้า: </span>
                      {readyChecklistOrder.customerNote}
                    </p>
                  </div>
                )}

                {checklistItems.map((item) => {
                  const isChecked = checkedItemIds.has(item.id);
                  const addonsText = formatSelectedOptionsSummary(
                    item.addonsSnapshot
                  );

                  return (
                    <label
                      key={item.id}
                      className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition select-none ${
                        isChecked
                          ? "border-emerald-300 bg-emerald-50/70"
                          : "border-brand-sand bg-white hover:border-brand-red/40 hover:bg-brand-cream/40"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleChecklistItem(item.id)}
                        className="sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition ${
                          isChecked
                            ? "border-emerald-600 bg-emerald-600 text-white"
                            : "border-stone-300 bg-white text-transparent"
                        }`}
                      >
                        <CheckIcon className="h-4 w-4 stroke-[3]" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-semibold sm:text-base ${
                            isChecked
                              ? "text-emerald-950 line-through decoration-emerald-600/60"
                              : "text-stone-900"
                          }`}
                        >
                          <span
                            className={`mr-1.5 inline-flex items-center rounded-md px-1.5 py-0.5 text-xs font-bold tabular-nums ${
                              isChecked
                                ? "bg-emerald-200/80 text-emerald-900"
                                : "bg-brand-blush text-brand-red"
                            }`}
                          >
                            x{item.quantity}
                          </span>
                          {item.itemNameSnapshot}
                        </p>

                        {addonsText && (
                          <p className="mt-1 text-xs font-medium leading-relaxed text-stone-600 sm:text-sm">
                            + {addonsText}
                          </p>
                        )}

                        {item.itemNote && (
                          <p className="mt-1 rounded-lg bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-900">
                            โน้ตเมนู: {item.itemNote}
                          </p>
                        )}
                      </div>
                    </label>
                  );
                })}
              </div>

              {/* Footer */}
              <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-brand-sand bg-white px-5 py-4">
                <button
                  type="button"
                  disabled={isConfirmingReady}
                  onClick={() => setReadyChecklistOrder(null)}
                  className="cursor-pointer rounded-2xl border border-stone-200 px-4 py-2.5 text-sm font-semibold text-stone-700 transition hover:bg-stone-50 disabled:opacity-50"
                >
                  ย้อนกลับ
                </button>
                <button
                  type="button"
                  disabled={!allChecked || isConfirmingReady}
                  onClick={() =>
                    handleStatusTransition(readyChecklistOrder, "ready")
                  }
                  className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-brand-red px-5 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-brand-red-dark disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-500"
                >
                  {isConfirmingReady ? (
                    <LoadingSpinnerIcon className="h-4 w-4 animate-spin" />
                  ) : (
                    <PackageCheckIcon className="h-4 w-4" />
                  )}
                  <span>
                    {allChecked
                      ? "ยืนยันทำอาหารเสร็จครบแล้ว"
                      : `ติ๊กให้ครบก่อน (${checkedCount}/${totalRows})`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Cancel order modal */}
      {cancelModalOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="ยืนยันการยกเลิกออเดอร์"
          onClick={() => setCancelModalOrder(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/70 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-brand-sand px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-stone-900">
                  ยกเลิกออเดอร์ คิว #{formatQueueCode(cancelModalOrder.queueNumber)}
                </h2>
                <p className="text-sm text-stone-600">
                  คุณ{cancelModalOrder.customerName} ·{" "}
                  {formatPriceTHB(cancelModalOrder.totalAmount)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCancelModalOrder(null)}
                aria-label="ปิดหน้าต่างยกเลิก"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-stone-100 text-stone-600 transition hover:bg-stone-200"
              >
                <CloseIcon className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmCancel} className="space-y-4 p-5">
              <div>
                <p className="mb-2 text-xs font-semibold text-stone-500">
                  เลือกเหตุผลด่วน (คลิกเพื่อเติมข้อความ)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_CANCEL_REASONS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setCancelReason(preset);
                        setCancelError("");
                      }}
                      className="cursor-pointer rounded-full border border-stone-200 bg-brand-cream px-3 py-1.5 text-left text-xs font-medium text-stone-700 transition hover:border-brand-red/40 hover:bg-brand-blush hover:text-brand-red"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="cancel-reason-input"
                  className="mb-1.5 block text-sm font-semibold text-stone-800"
                >
                  เหตุผลการยกเลิก (ลูกค้าจะเห็นข้อความนี้ในหน้าติดตามสถานะ)
                </label>
                <textarea
                  id="cancel-reason-input"
                  rows={3}
                  maxLength={500}
                  value={cancelReason}
                  onChange={(e) => {
                    setCancelReason(e.target.value);
                    if (cancelError) setCancelError("");
                  }}
                  placeholder="ระบุเหตุผลที่ยกเลิกออเดอร์..."
                  className="w-full rounded-2xl border border-stone-200 bg-brand-cream/40 px-3.5 py-2.5 text-sm text-stone-900 outline-none transition focus:border-brand-red focus:bg-white"
                />
              </div>

              {cancelError && (
                <p className="rounded-xl bg-brand-blush px-3 py-2 text-xs font-semibold text-brand-red">
                  {cancelError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setCancelModalOrder(null)}
                  className="cursor-pointer rounded-2xl border border-stone-200 px-4 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50"
                >
                  ย้อนกลับ
                </button>
                <button
                  type="submit"
                  disabled={updatingOrderId === cancelModalOrder.id}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-brand-red px-5 py-2.5 text-sm font-bold text-white transition hover:bg-brand-red-dark disabled:opacity-60"
                >
                  {updatingOrderId === cancelModalOrder.id && (
                    <LoadingSpinnerIcon className="h-4 w-4 animate-spin" />
                  )}
                  <span>ยืนยันยกเลิกออเดอร์</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
