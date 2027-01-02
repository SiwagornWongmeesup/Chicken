"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle as AlertCircleIcon,
  ArrowLeft as ArrowLeftIcon,
  BarChart3 as BarChartIcon,
  Calendar as CalendarIcon,
  ExternalLink as ExternalLinkIcon,
  RefreshCw as RefreshIcon,
  Search as SearchIcon,
  Star as StarIcon,
  TrendingUp as BestSellerIcon,
  UtensilsCrossed as MenuIcon,
} from "lucide-react";
import { fetchAdminSalesDashboard } from "@/services/adminDashboardService";
import { getTodayDateTH } from "@/services/adminOrderService";

const PRESET_OPTIONS = [
  { key: "today", label: "วันนี้" },
  { key: "7d", label: "7 วันล่าสุด" },
  { key: "30d", label: "30 วันล่าสุด" },
  { key: "this_month", label: "เดือนนี้" },
];

function formatCurrencyTHB(amount) {
  return `฿${Number(amount || 0).toLocaleString("th-TH", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

function formatShortDateTH(dateStr) {
  if (!dateStr) return "-";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return dateStr;
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  );
  return new Intl.DateTimeFormat("th-TH", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
  }).format(date);
}

function formatFullDateTH(dateStr) {
  if (!dateStr) return "-";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return dateStr;
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  );
  return new Intl.DateTimeFormat("th-TH", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatRangeLabel(range) {
  if (!range?.startDate) return "";
  if (range.startDate === range.endDate) {
    return formatFullDateTH(range.startDate);
  }
  return `${formatShortDateTH(range.startDate)} – ${formatFullDateTH(range.endDate)} (${range.daysCount} วัน)`;
}

export default function AdminDashboardPanel() {
  const todayDate = getTodayDateTH();

  const [activeQuery, setActiveQuery] = useState({
    preset: "today",
    startDate: todayDate,
    endDate: todayDate,
  });
  const [draftStartDate, setDraftStartDate] = useState(todayDate);
  const [draftEndDate, setDraftEndDate] = useState(todayDate);
  const [previousRangeQuery, setPreviousRangeQuery] = useState(null);

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const [hoveredDayDate, setHoveredDayDate] = useState(null);
  const [menuSortBy, setMenuSortBy] = useState("quantity"); // quantity | sales
  const [menuSearch, setMenuSearch] = useState("");

  const requestSeqRef = useRef(0);
  const cacheRef = useRef(new Map());

  const loadDashboard = useCallback(
    async ({ silent = false, bypassCache = false } = {}) => {
      const cacheKey = `${activeQuery.preset}|${activeQuery.startDate}|${activeQuery.endDate}`;

      if (bypassCache) {
        cacheRef.current.clear();
      } else {
        const cached = cacheRef.current.get(cacheKey);
        if (cached && Date.now() - cached.updatedAt < 30_000) {
          requestSeqRef.current += 1;
          setReport(cached.data);
          setDraftStartDate(cached.data.range.startDate || todayDate);
          setDraftEndDate(cached.data.range.endDate || todayDate);
          setHoveredDayDate(null);
          setErrorMessage("");
          setLoading(false);
          setRefreshing(false);
          return;
        }
      }

      const seq = ++requestSeqRef.current;

      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        const data = await fetchAdminSalesDashboard(activeQuery);
        if (seq !== requestSeqRef.current) return;

        if (cacheRef.current.size >= 20) {
          const oldestKey = cacheRef.current.keys().next().value;
          cacheRef.current.delete(oldestKey);
        }
        cacheRef.current.set(cacheKey, { data, updatedAt: Date.now() });

        setReport(data);
        setDraftStartDate(data.range.startDate || todayDate);
        setDraftEndDate(data.range.endDate || todayDate);
        setHoveredDayDate(null);
        setErrorMessage("");
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        setErrorMessage(
          err?.message || "ไม่สามารถโหลดรายงานยอดขายได้ กรุณาลองใหม่อีกครั้ง"
        );
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [activeQuery, todayDate]
  );

  useEffect(() => {
    loadDashboard({ silent: false, bypassCache: false });
  }, [loadDashboard]);

  function handleSelectPreset(presetKey) {
    setPreviousRangeQuery(null);
    setActiveQuery({
      preset: presetKey,
      startDate: todayDate,
      endDate: todayDate,
    });
  }

  function handleApplyCustomRange(event) {
    event.preventDefault();
    if (!draftStartDate || !draftEndDate) return;
    if (draftStartDate > draftEndDate) {
      setErrorMessage("วันที่เริ่มต้นต้องไม่มากกว่าวันที่สิ้นสุด");
      return;
    }

    setErrorMessage("");
    setPreviousRangeQuery(null);
    setActiveQuery({
      preset: "custom",
      startDate: draftStartDate,
      endDate: draftEndDate,
    });
  }

  function handleDrillDownDay(dateStr) {
    if (!dateStr) return;
    setPreviousRangeQuery(activeQuery);
    setActiveQuery({
      preset: "custom",
      startDate: dateStr,
      endDate: dateStr,
    });
  }

  function handleBackToPreviousRange() {
    if (!previousRangeQuery) return;
    const target = previousRangeQuery;
    setPreviousRangeQuery(null);
    setActiveQuery(target);
  }

  const dailySeries = report?.dailySeries || [];
  const summary = report?.summary || {
    totalOrders: 0,
    confirmedOrders: 0,
    completedOrders: 0,
    pendingOrders: 0,
    cancelledOrders: 0,
    totalRevenue: 0,
    subtotalRevenue: 0,
    deliveryFeeRevenue: 0,
    pendingRevenue: 0,
    averageOrderValue: 0,
    totalItemsSold: 0,
    reviewCount: 0,
    avgRating: 0,
  };

  const maxDailyRevenue = useMemo(() => {
    return dailySeries.reduce(
      (max, entry) => Math.max(max, Number(entry.totalRevenue) || 0),
      0
    );
  }, [dailySeries]);

  const highlightedDay = useMemo(() => {
    if (!dailySeries.length) return null;
    if (hoveredDayDate) {
      const matched = dailySeries.find((d) => d.date === hoveredDayDate);
      if (matched) return matched;
    }
    // Default highlight: highest-revenue day (or last day if all zero)
    return dailySeries.reduce((best, item) =>
      item.totalRevenue >= best.totalRevenue ? item : best
    );
  }, [dailySeries, hoveredDayDate]);

  const bestSellerInsights = useMemo(() => {
    const rawList = report?.menuBreakdown || [];
    if (rawList.length === 0) {
      return {
        topThree: [],
        mostFrequent: null,
        topRevenue: null,
      };
    }

    const byQuantity = [...rawList].sort(
      (a, b) =>
        b.totalQuantity - a.totalQuantity ||
        b.orderCount - a.orderCount ||
        b.totalSales - a.totalSales
    );

    const byOrderCount = [...rawList].sort(
      (a, b) =>
        b.orderCount - a.orderCount ||
        b.totalQuantity - a.totalQuantity ||
        b.totalSales - a.totalSales
    );

    const bySales = [...rawList].sort(
      (a, b) =>
        b.totalSales - a.totalSales ||
        b.totalQuantity - a.totalQuantity
    );

    return {
      topThree: byQuantity.slice(0, 3),
      mostFrequent: byOrderCount[0] || null,
      topRevenue: bySales[0] || null,
    };
  }, [report?.menuBreakdown]);

  const filteredMenuBreakdown = useMemo(() => {
    const rawList = report?.menuBreakdown || [];
    const keyword = menuSearch.trim().toLowerCase();

    const matched = keyword
      ? rawList.filter((item) =>
          (item.itemName || "").toLowerCase().includes(keyword)
        )
      : [...rawList];

    return matched.sort((a, b) => {
      if (menuSortBy === "orders") {
        return (
          b.orderCount - a.orderCount ||
          b.totalQuantity - a.totalQuantity ||
          b.totalSales - a.totalSales
        );
      }
      if (menuSortBy === "sales") {
        return b.totalSales - a.totalSales || b.totalQuantity - a.totalQuantity;
      }
      return b.totalQuantity - a.totalQuantity || b.totalSales - a.totalSales;
    });
  }, [report?.menuBreakdown, menuSearch, menuSortBy]);

  return (
    <section className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl">
            สรุปยอดขาย
          </h1>
          <p className="mt-1.5 text-base text-stone-600">
            คำนวณจากยอดขายออเดอร์ที่ยืนยันสลิปแล้ว และสรุปจำนวนจานที่ขายออกรายเมนู
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin352/orders"
            className="inline-flex items-center gap-1.5 rounded-xl border border-brand-sand bg-white px-3.5 py-2 text-sm font-medium text-stone-700 shadow-xs transition hover:border-stone-300 hover:bg-brand-cream hover:text-stone-900"
          >
            <span>ดูรายการออเดอร์</span>
            <ExternalLinkIcon className="h-4 w-4 text-stone-400" />
          </Link>

          <button
            type="button"
            onClick={() => loadDashboard({ silent: true, bypassCache: true })}
            disabled={loading || refreshing}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-brand-sand bg-white px-3.5 py-2 text-sm font-semibold text-stone-700 shadow-xs transition hover:border-brand-red/40 hover:bg-brand-blush/50 hover:text-brand-red disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshIcon
              className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
            />
            <span>รีเฟรช</span>
          </button>
        </div>
      </div>

      {/* Period selector bar */}
      <div className="rounded-2xl border border-brand-sand bg-white p-3.5 shadow-xs sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Quick presets */}
          <div
            role="tablist"
            aria-label="เลือกช่วงเวลารายงานยอดขาย"
            className="inline-flex flex-wrap gap-1 rounded-xl bg-brand-cream/70 p-1"
          >
            {PRESET_OPTIONS.map((option) => {
              const isSelected = activeQuery.preset === option.key;
              return (
                <button
                  key={option.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleSelectPreset(option.key)}
                  className={`cursor-pointer rounded-lg px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                    isSelected
                      ? "bg-brand-red text-white shadow-xs"
                      : "text-stone-600 hover:bg-white hover:text-stone-900"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          {/* Custom date range form */}
          <form
            onSubmit={handleApplyCustomRange}
            className="flex flex-wrap items-center gap-2"
          >
            <label className="relative flex items-center">
              <CalendarIcon className="pointer-events-none absolute left-3 h-4 w-4 text-stone-400" />
              <input
                type="date"
                value={draftStartDate}
                max={todayDate}
                onChange={(e) => setDraftStartDate(e.target.value)}
                aria-label="วันที่เริ่มต้น"
                className="rounded-xl border border-stone-200 bg-brand-cream/40 py-2 pl-9 pr-3 text-sm font-medium tabular-nums text-stone-800 outline-none transition focus:border-brand-red focus:bg-white"
              />
            </label>

            <span className="text-xs font-medium text-stone-400">ถึง</span>

            <label className="relative flex items-center">
              <CalendarIcon className="pointer-events-none absolute left-3 h-4 w-4 text-stone-400" />
              <input
                type="date"
                value={draftEndDate}
                max={todayDate}
                onChange={(e) => setDraftEndDate(e.target.value)}
                aria-label="วันที่สิ้นสุด"
                className="rounded-xl border border-stone-200 bg-brand-cream/40 py-2 pl-9 pr-3 text-sm font-medium tabular-nums text-stone-800 outline-none transition focus:border-brand-red focus:bg-white"
              />
            </label>

            <button
              type="submit"
              disabled={loading}
              className="cursor-pointer rounded-xl bg-brand-red px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-red-dark disabled:cursor-not-allowed disabled:opacity-60"
            >
              ดูรายงาน
            </button>
          </form>
        </div>

        {/* Active date range indicator & drill-down back button */}
        {report?.range && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-brand-sand pt-3 text-xs text-stone-500">
            <span className="font-medium text-stone-700 tabular-nums">
              ช่วงข้อมูล: {formatRangeLabel(report.range)}
            </span>

            {previousRangeQuery && (
              <button
                type="button"
                onClick={handleBackToPreviousRange}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-brand-blush px-2.5 py-1 text-xs font-semibold text-brand-red transition hover:bg-rose-100"
              >
                <ArrowLeftIcon className="h-3.5 w-3.5" />
                <span>กลับไปดูช่วงเวลาก่อนหน้า</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Error alert */}
      {errorMessage && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-brand-blush px-4 py-3 text-sm font-medium text-brand-red"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircleIcon className="h-5 w-5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => loadDashboard({ silent: false })}
            className="cursor-pointer rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-brand-red shadow-xs hover:bg-rose-50"
          >
            ลองใหม่
          </button>
        </div>
      )}

      {/* Main Content */}
      {loading ? (
        <div
          aria-busy="true"
          aria-label="กำลังโหลดข้อมูลสรุปยอดขาย"
          className="space-y-5"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-28 animate-pulse rounded-2xl border border-brand-sand bg-white p-5"
              />
            ))}
          </div>
          <div className="h-64 animate-pulse rounded-2xl border border-brand-sand bg-white" />
          <div className="h-72 animate-pulse rounded-2xl border border-brand-sand bg-white" />
        </div>
      ) : (
        <>
          {/* 4 Restrained KPI Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-brand-sand bg-white p-5 shadow-xs">
              <p className="text-xs font-medium text-stone-500">
                ยอดขายรวม (ยืนยันสลิปแล้ว)
              </p>
              <p className="mt-2 text-3xl font-bold tracking-tight text-stone-900 tabular-nums">
                {formatCurrencyTHB(summary.totalRevenue)}
              </p>
              <p className="mt-1.5 text-xs text-stone-500 tabular-nums">
                ค่าอาหาร {formatCurrencyTHB(summary.subtotalRevenue)} · ค่าส่ง{" "}
                {formatCurrencyTHB(summary.deliveryFeeRevenue)}
              </p>
            </div>

            <div className="rounded-2xl border border-brand-sand bg-white p-5 shadow-xs">
              <p className="text-xs font-medium text-stone-500">
                ออเดอร์ที่ยืนยันแล้ว
              </p>
              <p className="mt-2 text-3xl font-bold tracking-tight text-stone-900 tabular-nums">
                {summary.confirmedOrders.toLocaleString("th-TH")}
                <span className="ml-1.5 text-sm font-medium text-stone-500">
                  ออเดอร์
                </span>
              </p>
              <p className="mt-1.5 text-xs text-stone-500 tabular-nums">
                ส่งสำเร็จ {summary.completedOrders} · รอตรวจสลิป{" "}
                {summary.pendingOrders} · ยกเลิก {summary.cancelledOrders}
              </p>
            </div>

            <div className="rounded-2xl border border-brand-sand bg-white p-5 shadow-xs">
              <p className="text-xs font-medium text-stone-500">
                ยอดขายเฉลี่ยต่อออเดอร์
              </p>
              <p className="mt-2 text-3xl font-bold tracking-tight text-stone-900 tabular-nums">
                {formatCurrencyTHB(summary.averageOrderValue)}
              </p>
              <p className="mt-1.5 text-xs text-stone-500 tabular-nums">
                {summary.pendingRevenue > 0
                  ? `รอยืนยันสลิปอีก ${formatCurrencyTHB(summary.pendingRevenue)}`
                  : "คำนวณจากบิลที่ยืนยันแล้ว"}
              </p>
            </div>

            <div className="rounded-2xl border border-brand-sand bg-white p-5 shadow-xs">
              <p className="text-xs font-medium text-stone-500">
                จำนวนอาหารที่ขายออก
              </p>
              <p className="mt-2 text-3xl font-bold tracking-tight text-stone-900 tabular-nums">
                {summary.totalItemsSold.toLocaleString("th-TH")}
                <span className="ml-1.5 text-sm font-medium text-stone-500">
                  ชิ้น / จาน
                </span>
              </p>
              <p className="mt-1.5 flex items-center gap-1 text-xs text-stone-500 tabular-nums">
                {summary.reviewCount > 0 ? (
                  <>
                    <StarIcon className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                    <span>
                      รีวิวเฉลี่ย {summary.avgRating}/5 ({summary.reviewCount}{" "}
                      รีวิว)
                    </span>
                  </>
                ) : (
                  <span>
                    จากทั้งหมด {report?.menuBreakdown?.length || 0} เมนูที่ขายได้
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Daily Sales Bar Chart (shown when range spans multiple days) */}
          {dailySeries.length > 1 && (
            <div className="rounded-2xl border border-brand-sand bg-white p-5 shadow-xs sm:p-6">
              <div className="flex flex-col gap-3 border-b border-brand-sand pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-cream text-brand-red">
                    <BarChartIcon className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-stone-900">
                      ยอดขายรายวัน
                    </h2>
                    <p className="text-xs text-stone-500">
                      คลิกที่แท่งวันใดก็ได้เพื่อเจาะดูว่าวันนั้นเมนูอะไรออกกี่ชิ้น
                    </p>
                  </div>
                </div>

                {highlightedDay && (
                  <div className="rounded-xl border border-brand-sand bg-brand-cream/60 px-3.5 py-2 text-xs tabular-nums">
                    <p className="font-semibold text-stone-900">
                      {formatFullDateTH(highlightedDay.date)}
                    </p>
                    <p className="mt-0.5 text-stone-600">
                      ยอดขาย{" "}
                      <span className="font-bold text-brand-red">
                        {formatCurrencyTHB(highlightedDay.totalRevenue)}
                      </span>{" "}
                      · {highlightedDay.confirmedOrders} ออเดอร์ ·{" "}
                      {highlightedDay.totalItemsSold} ชิ้น
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-5 overflow-x-auto pb-2">
                <div
                  className="flex h-52 items-end gap-1.5 sm:gap-2"
                  style={{
                    minWidth:
                      dailySeries.length > 12
                        ? `${dailySeries.length * 36}px`
                        : "100%",
                  }}
                >
                  {dailySeries.map((day) => {
                    const ratio =
                      maxDailyRevenue > 0
                        ? day.totalRevenue / maxDailyRevenue
                        : 0;
                    const heightPercent =
                      day.totalRevenue > 0 ? Math.max(8, Math.round(ratio * 100)) : 2;
                    const isHighlighted = highlightedDay?.date === day.date;

                    return (
                      <button
                        key={day.date}
                        type="button"
                        onMouseEnter={() => setHoveredDayDate(day.date)}
                        onFocus={() => setHoveredDayDate(day.date)}
                        onClick={() => handleDrillDownDay(day.date)}
                        title={`${formatFullDateTH(day.date)}: ${formatCurrencyTHB(day.totalRevenue)} (${day.confirmedOrders} ออเดอร์)`}
                        className="group flex h-full flex-1 cursor-pointer flex-col items-center justify-end gap-1.5 focus-visible:outline-none"
                      >
                        <span
                          className={`text-[10px] font-semibold tabular-nums transition ${
                            isHighlighted
                              ? "text-stone-900"
                              : "text-stone-400 opacity-0 group-hover:opacity-100"
                          }`}
                        >
                          {day.totalRevenue > 0
                            ? formatCurrencyTHB(day.totalRevenue)
                            : ""}
                        </span>

                        <div className="flex w-full flex-1 items-end justify-center">
                          <div
                            style={{ height: `${heightPercent}%` }}
                            className={`w-full max-w-10 rounded-t-lg transition-all duration-150 ${
                              day.totalRevenue === 0
                                ? "bg-stone-100 group-hover:bg-stone-200"
                                : isHighlighted
                                  ? "bg-brand-red"
                                  : "bg-brand-red/75 group-hover:bg-brand-red"
                            }`}
                          />
                        </div>

                        <span
                          className={`whitespace-nowrap text-[11px] tabular-nums ${
                            isHighlighted
                              ? "font-semibold text-stone-900"
                              : "font-medium text-stone-500"
                          }`}
                        >
                          {formatShortDateTH(day.date)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Best Sellers & Most Ordered Spotlight */}
          {bestSellerInsights.topThree.length > 0 && (
            <div className="rounded-2xl border border-brand-sand bg-white shadow-xs">
              <div className="flex flex-col gap-3 border-b border-brand-sand p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-blush text-brand-red">
                    <BestSellerIcon className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-stone-900">
                      เมนูขายดี &amp; คนสั่งบ่อยที่สุด (Top {bestSellerInsights.topThree.length})
                    </h2>
                    <p className="text-xs text-stone-500">
                      สรุปเมนูยอดนิยมประจำช่วงเวลาที่เลือก เพื่อช่วยวางแผนสต๊อกวัตถุดิบ
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 text-xs">
                  {bestSellerInsights.mostFrequent && (
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-brand-sand bg-brand-cream/70 px-3 py-1.5 text-stone-700">
                      <span className="font-medium text-stone-500">สั่งบ่อยสุด:</span>
                      <span className="font-semibold text-stone-900">
                        {bestSellerInsights.mostFrequent.itemName}
                      </span>
                      <span className="text-stone-500 tabular-nums">
                        ({bestSellerInsights.mostFrequent.orderCount} บิล)
                      </span>
                    </span>
                  )}
                  {bestSellerInsights.topRevenue && (
                    <span className="inline-flex items-center gap-1.5 rounded-xl border border-brand-sand bg-brand-cream/70 px-3 py-1.5 text-stone-700">
                      <span className="font-medium text-stone-500">ทำเงินสูงสุด:</span>
                      <span className="font-semibold text-stone-900">
                        {bestSellerInsights.topRevenue.itemName}
                      </span>
                      <span className="font-semibold text-brand-red tabular-nums">
                        ({formatCurrencyTHB(bestSellerInsights.topRevenue.totalSales)})
                      </span>
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 divide-y divide-brand-sand md:grid-cols-3 md:divide-x md:divide-y-0">
                {bestSellerInsights.topThree.map((item, index) => {
                  const orderSharePercent =
                    summary.confirmedOrders > 0
                      ? Math.round((item.orderCount / summary.confirmedOrders) * 100)
                      : 0;
                  const rankBadgeClass =
                    index === 0
                      ? "bg-brand-red text-white"
                      : index === 1
                        ? "bg-brand-blush text-brand-red"
                        : "bg-stone-100 text-stone-700";

                  return (
                    <div key={item.itemName} className="p-5 sm:px-6">
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`inline-flex items-center rounded-lg px-2 py-0.5 text-xs font-bold tabular-nums ${rankBadgeClass}`}
                        >
                          อันดับ #{index + 1}
                        </span>
                        <span className="text-xs font-semibold text-stone-500 tabular-nums">
                          {formatCurrencyTHB(item.totalSales)}
                        </span>
                      </div>

                      <p className="mt-2.5 text-base font-bold text-stone-900">
                        {item.itemName}
                      </p>

                      <div className="mt-3 flex items-baseline justify-between gap-2 tabular-nums">
                        <p className="text-2xl font-bold text-stone-900">
                          {item.totalQuantity.toLocaleString("th-TH")}
                          <span className="ml-1 text-xs font-medium text-stone-500">
                            ชิ้น
                          </span>
                        </p>
                        <p className="text-xs font-medium text-stone-600">
                          สั่งใน {item.orderCount} บิล ({orderSharePercent}%)
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Top Menu Breakdown Table */}
          <div className="rounded-2xl border border-brand-sand bg-white shadow-xs">
            <div className="flex flex-col gap-3 border-b border-brand-sand p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-cream text-brand-red">
                  <MenuIcon className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-stone-900">
                    สรุปยอดขายรายเมนู
                  </h2>
                  <p className="text-xs text-stone-500">
                    แสดงว่าเมนูไหนออกกี่ชิ้นและทำยอดขายเท่าไหร่ในช่วงเวลาที่เลือก
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    value={menuSearch}
                    onChange={(e) => setMenuSearch(e.target.value)}
                    placeholder="กรองชื่อเมนู..."
                    className="w-44 rounded-xl border border-stone-200 bg-brand-cream/40 py-1.5 pl-8 pr-3 text-xs text-stone-800 outline-none transition placeholder:text-stone-400 focus:border-brand-red focus:bg-white sm:text-sm"
                  />
                </div>

                <div className="inline-flex rounded-xl bg-brand-cream/80 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setMenuSortBy("quantity")}
                    className={`cursor-pointer rounded-lg px-2.5 py-1.5 font-semibold transition ${
                      menuSortBy === "quantity"
                        ? "bg-white text-stone-900 shadow-xs"
                        : "text-stone-500 hover:text-stone-800"
                    }`}
                  >
                    จำนวนชิ้น
                  </button>
                  <button
                    type="button"
                    onClick={() => setMenuSortBy("orders")}
                    className={`cursor-pointer rounded-lg px-2.5 py-1.5 font-semibold transition ${
                      menuSortBy === "orders"
                        ? "bg-white text-stone-900 shadow-xs"
                        : "text-stone-500 hover:text-stone-800"
                    }`}
                  >
                    สั่งบ่อยสุด (บิล)
                  </button>
                  <button
                    type="button"
                    onClick={() => setMenuSortBy("sales")}
                    className={`cursor-pointer rounded-lg px-2.5 py-1.5 font-semibold transition ${
                      menuSortBy === "sales"
                        ? "bg-white text-stone-900 shadow-xs"
                        : "text-stone-500 hover:text-stone-800"
                    }`}
                  >
                    ยอดขายสูงสุด
                  </button>
                </div>
              </div>
            </div>

            {filteredMenuBreakdown.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <p className="text-sm font-semibold text-stone-800">
                  {menuSearch.trim()
                    ? `ไม่พบเมนูที่ตรงกับ "${menuSearch.trim()}"`
                    : "ยังไม่มียอดขายเมนูที่ยืนยันแล้วในช่วงเวลานี้"}
                </p>
                <p className="mt-1 text-xs text-stone-500">
                  ยอดขายจะนับเมื่อแอดมินตรวจสลิปและกดเริ่มทำออเดอร์แล้ว
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-brand-sand bg-brand-cream/40 text-xs font-semibold text-stone-500">
                      <th className="w-12 px-5 py-3 text-center">#</th>
                      <th className="px-4 py-3">ชื่อเมนู</th>
                      <th className="px-4 py-3 text-right">จำนวนที่ออก</th>
                      <th className="hidden px-4 py-3 text-right sm:table-cell">
                        จำนวนบิล
                      </th>
                      <th className="px-5 py-3 text-right">ยอดขาย</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-sand/80">
                    {filteredMenuBreakdown.map((item, index) => (
                      <tr
                        key={item.itemName}
                        className="transition hover:bg-brand-cream/35"
                      >
                        <td className="px-5 py-3.5 text-center text-xs font-semibold text-stone-400 tabular-nums">
                          {index + 1}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-stone-900">
                            {item.itemName}
                          </p>
                          <div className="mt-1.5 flex items-center gap-2">
                            <div className="h-1.5 w-28 overflow-hidden rounded-full bg-stone-100">
                              <div
                                style={{
                                  width: `${Math.min(100, Math.max(4, item.salesSharePercent))}%`,
                                }}
                                className="h-full rounded-full bg-brand-red/80"
                              />
                            </div>
                            <span className="text-[11px] text-stone-500 tabular-nums">
                              {item.salesSharePercent}% ของยอดอาหาร
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums">
                          <span className="inline-flex items-center rounded-lg bg-brand-cream px-2.5 py-1 text-sm font-bold text-stone-900">
                            {item.totalQuantity.toLocaleString("th-TH")} ชิ้น
                          </span>
                        </td>
                        <td className="hidden px-4 py-3.5 text-right text-stone-600 tabular-nums sm:table-cell">
                          {item.orderCount.toLocaleString("th-TH")} ออเดอร์
                        </td>
                        <td className="px-5 py-3.5 text-right font-semibold text-stone-900 tabular-nums">
                          {formatCurrencyTHB(item.totalSales)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
