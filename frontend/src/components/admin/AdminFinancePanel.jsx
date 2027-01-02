"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle as AlertCircleIcon,
  ArrowLeft as ArrowLeftIcon,
  Award as ProfitIcon,
  Calendar as CalendarIcon,
  Check as SaveCheckIcon,
  CheckCircle2 as CheckCircleIcon,
  Loader2 as LoadingSpinnerIcon,
  Minus as MinusIcon,
  Package as IngredientIcon,
  Plus as PlusIcon,
  RefreshCw as RefreshIcon,
  RotateCcw as ResetCostIcon,
  Search as SearchIcon,
  ShoppingBag as ExpenseBagIcon,
  ShoppingCart as RevenueCartIcon,
  Trash2 as TrashIcon,
  UtensilsCrossed as MenuFallbackIcon,
  X as CloseIcon,
} from "lucide-react";
import {
  createAdminFinanceTransaction,
  deleteAdminFinanceTransaction,
  fetchAdminFinanceOverview,
  updateAdminMenuCostPrice,
} from "@/services/adminFinanceService";
import { getTodayDateTH } from "@/services/adminOrderService";

const PRESET_OPTIONS = [
  { key: "today", label: "วันนี้" },
  { key: "7d", label: "7 วันล่าสุด" },
  { key: "30d", label: "30 วันล่าสุด" },
  { key: "this_month", label: "เดือนนี้" },
];

const DEFAULT_INCOME_CATEGORIES = ["หน้าร้าน", "เดลิเวอรี่", "ออนไลน์", "อื่นๆ"];
const DEFAULT_EXPENSE_CATEGORIES = [
  "วัตถุดิบ",
  "แพ็กเกจจิ้ง",
  "ค่าแก๊ส",
  "ค่าส่ง",
  "อื่นๆ",
];

function formatBaht(amount, { showSign = false } = {}) {
  const num = Number(amount || 0);
  const absFormatted = Math.abs(num).toLocaleString("th-TH", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  if (showSign) {
    if (num > 0) return `+฿${absFormatted}.-`;
    if (num < 0) return `-฿${absFormatted}.-`;
    return `฿0.-`;
  }
  return num < 0 ? `-฿${absFormatted}.-` : `฿${absFormatted}.-`;
}

function formatNumberPlain(amount) {
  return Number(amount || 0).toLocaleString("th-TH", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function formatShortDateTH(dateStr) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ""));
  if (!match) return dateStr || "-";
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
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ""));
  if (!match) return dateStr || "-";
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

export default function AdminFinancePanel() {
  const todayDate = getTodayDateTH();

  const [activeQuery, setActiveQuery] = useState({
    preset: "7d",
    startDate: todayDate,
    endDate: todayDate,
  });
  const [draftStartDate, setDraftStartDate] = useState(todayDate);
  const [draftEndDate, setDraftEndDate] = useState(todayDate);
  const [previousRangeQuery, setPreviousRangeQuery] = useState(null);

  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [feedbackNotice, setFeedbackNotice] = useState("");

  // Modal recorder state (Option A)
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);
  const [recordType, setRecordType] = useState("expense"); // "expense" | "income"
  const [recordForm, setRecordForm] = useState({
    transactionDate: todayDate,
    category: "วัตถุดิบ",
    title: "",
    amount: "",
  });
  const [modalError, setModalError] = useState("");
  const [submittingRecord, setSubmittingRecord] = useState(false);
  const [deletingTxId, setDeletingTxId] = useState(null);
  const [txFilterType, setTxFilterType] = useState("all"); // "all" | "income" | "expense"

  // Menu cost inline drafts + filters
  const [costDrafts, setCostDrafts] = useState({});
  const [savingCostMenuId, setSavingCostMenuId] = useState(null);
  const [menuSearch, setMenuSearch] = useState("");
  const [menuSortBy, setMenuSortBy] = useState("sold"); // "sold" | "profit" | "catalog"
  const [onlySoldMenus, setOnlySoldMenus] = useState(false);

  // Chart hover state
  const [hoveredChartDate, setHoveredChartDate] = useState(null);

  const recordTitleInputRef = useRef(null);
  const requestSeqRef = useRef(0);
  const cacheRef = useRef(new Map());

  const loadOverview = useCallback(
    async ({ silent = false, bypassCache = false } = {}) => {
      const cacheKey = `${activeQuery.preset}|${activeQuery.startDate}|${activeQuery.endDate}`;

      if (bypassCache) {
        cacheRef.current.clear();
      } else {
        const cached = cacheRef.current.get(cacheKey);
        if (cached && Date.now() - cached.updatedAt < 30_000) {
          requestSeqRef.current += 1;
          setOverview(cached.data);
          setDraftStartDate(cached.data.range.startDate || todayDate);
          setDraftEndDate(cached.data.range.endDate || todayDate);
          setHoveredChartDate(null);
          setCostDrafts((prev) => {
            const next = {};
            for (const menu of cached.data.menuCosts) {
              next[menu.id] =
                prev[menu.id] !== undefined && prev[menu.id] !== String(menu.costPrice)
                  ? prev[menu.id]
                  : String(menu.costPrice);
            }
            return next;
          });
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
        const data = await fetchAdminFinanceOverview(activeQuery);
        if (seq !== requestSeqRef.current) return;

        if (cacheRef.current.size >= 20) {
          const oldestKey = cacheRef.current.keys().next().value;
          cacheRef.current.delete(oldestKey);
        }
        cacheRef.current.set(cacheKey, { data, updatedAt: Date.now() });

        setOverview(data);
        setDraftStartDate(data.range.startDate || todayDate);
        setDraftEndDate(data.range.endDate || todayDate);
        setHoveredChartDate(null);
        setCostDrafts((prev) => {
          const next = {};
          for (const menu of data.menuCosts) {
            next[menu.id] =
              prev[menu.id] !== undefined && prev[menu.id] !== String(menu.costPrice)
                ? prev[menu.id]
                : String(menu.costPrice);
          }
          return next;
        });
        setErrorMessage("");
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        setErrorMessage(
          err?.message || "ไม่สามารถโหลดข้อมูลรายรับ–รายจ่ายได้ กรุณาลองใหม่อีกครั้ง"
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
    loadOverview({ silent: false, bypassCache: false });
  }, [loadOverview]);

  useEffect(() => {
    if (!feedbackNotice) return undefined;
    const timer = setTimeout(() => setFeedbackNotice(""), 4000);
    return () => clearTimeout(timer);
  }, [feedbackNotice]);

  useEffect(() => {
    if (!isRecordModalOpen) return undefined;

    const focusTimer = setTimeout(() => {
      recordTitleInputRef.current?.focus();
    }, 50);

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setIsRecordModalOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isRecordModalOpen]);

  const incomeCategories =
    overview?.categories?.income || DEFAULT_INCOME_CATEGORIES;
  const expenseCategories =
    overview?.categories?.expense || DEFAULT_EXPENSE_CATEGORIES;

  const activeCategories =
    recordType === "income" ? incomeCategories : expenseCategories;

  function openRecordModal(defaultType = "expense") {
    setRecordType(defaultType);
    setModalError("");
    const defaultCat =
      defaultType === "income" ? incomeCategories[0] : expenseCategories[0];
    setRecordForm((prev) => ({
      ...prev,
      transactionDate: prev.transactionDate || todayDate,
      category: defaultCat,
    }));
    setIsRecordModalOpen(true);
  }

  function handleSwitchRecordType(nextType) {
    setRecordType(nextType);
    setModalError("");
    const nextDefaultCat =
      nextType === "income" ? incomeCategories[0] : expenseCategories[0];
    setRecordForm((prev) => ({
      ...prev,
      category: nextDefaultCat,
    }));
  }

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
    setRecordForm((prev) => ({ ...prev, transactionDate: dateStr }));
  }

  function handleBackToPreviousRange() {
    if (!previousRangeQuery) return;
    const target = previousRangeQuery;
    setPreviousRangeQuery(null);
    setActiveQuery(target);
  }

  const summary = overview?.summary || {
    onlineRevenue: 0,
    onlineOrderCount: 0,
    manualIncome: 0,
    totalIncome: 0,
    totalExpense: 0,
    netProfit: 0,
    profitMarginPercent: 0,
    ingredientExpense: 0,
    totalMenuItemsSold: 0,
    estimatedMenuCostTotal: 0,
    estimatedMenuProfitTotal: 0,
  };

  const dailyChart = overview?.dailyChart || [];
  const transactions = overview?.transactions || [];
  const allMenuCosts = overview?.menuCosts || [];

  const soldMenusCount = useMemo(
    () => allMenuCosts.filter((m) => m.soldQuantity > 0).length,
    [allMenuCosts]
  );

  const maxChartValue = useMemo(() => {
    return dailyChart.reduce(
      (max, day) => Math.max(max, day.totalIncome, day.totalExpense),
      0
    );
  }, [dailyChart]);

  const highlightedChartDay = useMemo(() => {
    if (!dailyChart.length) return null;
    if (hoveredChartDate) {
      const matched = dailyChart.find((d) => d.date === hoveredChartDate);
      if (matched) return matched;
    }
    return dailyChart.reduce((best, item) =>
      item.totalIncome + item.totalExpense >= best.totalIncome + best.totalExpense
        ? item
        : best
    );
  }, [dailyChart, hoveredChartDate]);

  const filteredTransactions = useMemo(() => {
    if (txFilterType === "all") return transactions;
    return transactions.filter((tx) => tx.type === txFilterType);
  }, [transactions, txFilterType]);

  const filteredMenuCosts = useMemo(() => {
    const keyword = menuSearch.trim().toLowerCase();

    const matched = allMenuCosts.filter((item) => {
      if (onlySoldMenus && item.soldQuantity <= 0) return false;
      if (!keyword) return true;
      return (
        (item.name || "").toLowerCase().includes(keyword) ||
        (item.categoryName || "").toLowerCase().includes(keyword)
      );
    });

    if (menuSortBy === "sold") {
      return [...matched].sort(
        (a, b) => b.soldQuantity - a.soldQuantity || b.totalProfit - a.totalProfit
      );
    }
    if (menuSortBy === "profit") {
      return [...matched].sort(
        (a, b) => b.totalProfit - a.totalProfit || b.soldQuantity - a.soldQuantity
      );
    }
    return matched;
  }, [allMenuCosts, onlySoldMenus, menuSearch, menuSortBy]);

  async function handleSubmitRecord(event) {
    event.preventDefault();
    if (submittingRecord) return;

    const title = recordForm.title.trim();
    const amount = Number(recordForm.amount);

    if (!title) {
      setModalError("กรุณากรอกรายละเอียดรายการก่อนบันทึก");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setModalError("กรุณากรอกจำนวนเงินที่มากกว่า 0 บาท");
      return;
    }

    setSubmittingRecord(true);
    setModalError("");

    try {
      await createAdminFinanceTransaction({
        transactionDate: recordForm.transactionDate || todayDate,
        type: recordType,
        category: recordForm.category,
        title,
        amount,
      });

      setRecordForm((prev) => ({ ...prev, title: "", amount: "" }));
      setIsRecordModalOpen(false);
      setFeedbackNotice(
        recordType === "income"
          ? "บันทึกรายรับเรียบร้อยแล้ว"
          : "บันทึกรายจ่ายเรียบร้อยแล้ว"
      );
      await loadOverview({ silent: true, bypassCache: true });
    } catch (err) {
      setModalError(
        err?.message || "ไม่สามารถบันทึกรายการได้ กรุณาลองใหม่อีกครั้ง"
      );
    } finally {
      setSubmittingRecord(false);
    }
  }

  async function handleDeleteTransaction(tx) {
    if (deletingTxId !== null) return;
    setDeletingTxId(tx.id);
    setErrorMessage("");

    try {
      await deleteAdminFinanceTransaction(tx.id);
      setFeedbackNotice(`ลบรายการ "${tx.title}" เรียบร้อยแล้ว`);
      await loadOverview({ silent: true, bypassCache: true });
    } catch (err) {
      setErrorMessage(err?.message || "ไม่สามารถลบรายการได้ กรุณาลองใหม่");
    } finally {
      setDeletingTxId(null);
    }
  }

  async function handleSaveMenuCost(menu, overrideCost = null) {
    if (savingCostMenuId !== null) return;

    const rawValue =
      overrideCost !== null ? overrideCost : costDrafts[menu.id] ?? menu.costPrice;
    const numericCost = Number(rawValue);

    if (!Number.isFinite(numericCost) || numericCost < 0) {
      setErrorMessage("กรุณากรอกต้นทุนต่อชิ้นเป็นตัวเลขตั้งแต่ 0 ขึ้นไป");
      return;
    }

    setSavingCostMenuId(menu.id);
    setErrorMessage("");

    try {
      const updated = await updateAdminMenuCostPrice({
        menuItemId: menu.id,
        costPrice: numericCost,
      });

      setCostDrafts((prev) => ({
        ...prev,
        [menu.id]: String(updated.costPrice),
      }));
      setFeedbackNotice(
        `บันทึกต้นทุนเมนู "${updated.name}" (${formatNumberPlain(updated.costPrice)}.- / ชิ้น) เรียบร้อยแล้ว`
      );
      await loadOverview({ silent: true, bypassCache: true });
    } catch (err) {
      setErrorMessage(
        err?.message || "ไม่สามารถบันทึกต้นทุนเมนูได้ กรุณาลองใหม่"
      );
    } finally {
      setSavingCostMenuId(null);
    }
  }

  return (
    <section className="space-y-5 sm:space-y-6">
      {/* Page header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-4xl">
            รายรับ - รายจ่าย และต้นทุน
          </h1>
          <p className="mt-1 text-sm text-stone-600 sm:text-base">
            รวมยอดขายออนไลน์อัตโนมัติ บันทึกรายรับ–รายจ่าย และคำนวณกำไรต่อเมนู
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => loadOverview({ silent: true, bypassCache: true })}
            disabled={loading || refreshing}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-brand-sand bg-white px-3.5 py-2.5 text-sm font-semibold text-stone-700 shadow-xs transition hover:border-brand-red/40 hover:bg-brand-blush/50 hover:text-brand-red disabled:opacity-60"
          >
            <RefreshIcon
              className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
            />
            <span>รีเฟรช</span>
          </button>

          <button
            type="button"
            onClick={() => openRecordModal("expense")}
            className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-brand-red px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-red-dark sm:flex-none"
          >
            <PlusIcon className="h-4 w-4" />
            <span>บันทึกรายรับ-รายจ่าย</span>
          </button>
        </div>
      </div>

      {/* Period selector bar (mobile-friendly 2x2 presets + responsive date range) */}
      <div className="rounded-2xl border border-brand-sand bg-white p-3.5 shadow-xs sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="tablist"
            aria-label="เลือกช่วงเวลาดูรายรับรายจ่าย"
            className="grid grid-cols-2 gap-1 rounded-xl bg-brand-cream/70 p-1 sm:inline-flex"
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
                  className={`cursor-pointer rounded-lg px-3 py-2 text-center text-xs font-semibold transition sm:px-3.5 sm:text-sm ${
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

          <form
            onSubmit={handleApplyCustomRange}
            className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center"
          >
            <label className="relative flex items-center">
              <CalendarIcon className="pointer-events-none absolute left-3 h-4 w-4 text-stone-400" />
              <input
                type="date"
                value={draftStartDate}
                max={todayDate}
                onChange={(e) => setDraftStartDate(e.target.value)}
                aria-label="วันที่เริ่มต้น"
                className="w-full rounded-xl border border-stone-200 bg-brand-cream/40 py-2 pl-9 pr-2.5 text-xs font-medium tabular-nums text-stone-800 outline-none transition focus:border-brand-red focus:bg-white sm:w-auto sm:pr-3 sm:text-sm"
              />
            </label>

            <label className="relative flex items-center">
              <CalendarIcon className="pointer-events-none absolute left-3 h-4 w-4 text-stone-400" />
              <input
                type="date"
                value={draftEndDate}
                max={todayDate}
                onChange={(e) => setDraftEndDate(e.target.value)}
                aria-label="วันที่สิ้นสุด"
                className="w-full rounded-xl border border-stone-200 bg-brand-cream/40 py-2 pl-9 pr-2.5 text-xs font-medium tabular-nums text-stone-800 outline-none transition focus:border-brand-red focus:bg-white sm:w-auto sm:pr-3 sm:text-sm"
              />
            </label>

            <button
              type="submit"
              disabled={loading}
              className="col-span-2 cursor-pointer rounded-xl bg-brand-red px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-red-dark disabled:cursor-not-allowed disabled:opacity-60 sm:col-span-1"
            >
              ดูรายงาน
            </button>
          </form>
        </div>

        {overview?.range && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-brand-sand pt-3 text-xs text-stone-500">
            <span className="font-medium text-stone-700 tabular-nums">
              ช่วงข้อมูล: {formatRangeLabel(overview.range)}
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

      {/* Feedback & Error Alerts */}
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
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-brand-blush px-4 py-3 text-sm font-medium text-brand-red"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircleIcon className="h-5 w-5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage("")}
            className="cursor-pointer rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-brand-red shadow-xs hover:bg-rose-50"
          >
            ปิด
          </button>
        </div>
      )}

      {loading ? (
        <div
          aria-busy="true"
          aria-label="กำลังโหลดข้อมูลการเงิน"
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-28 animate-pulse rounded-2xl border border-brand-sand bg-white"
              />
            ))}
          </div>
          <div className="h-64 animate-pulse rounded-2xl border border-brand-sand bg-white" />
          <div className="h-72 animate-pulse rounded-2xl border border-brand-sand bg-white" />
        </div>
      ) : (
        <>
          {/* 4 KPI Summary Cards (2x2 compact on mobile/tablet, 4-col on desktop) */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-2xl border border-brand-sand bg-white p-4 shadow-xs sm:p-5">
              <div className="flex items-center justify-between gap-1.5">
                <p className="text-xs font-semibold text-stone-500">
                  ยอดขายรวม (รายรับ)
                </p>
                <RevenueCartIcon className="h-4 w-4 shrink-0 text-amber-500" />
              </div>
              <p className="mt-1.5 text-xl font-bold tracking-tight text-stone-900 tabular-nums sm:mt-2 sm:text-3xl">
                {formatBaht(summary.totalIncome)}
              </p>
              <p className="mt-1 text-[11px] leading-snug text-stone-500 tabular-nums sm:text-xs">
                ออนไลน์ {formatBaht(summary.onlineRevenue)} · จดเพิ่ม{" "}
                {formatBaht(summary.manualIncome)}
              </p>
            </div>

            <div className="rounded-2xl border border-brand-sand bg-white p-4 shadow-xs sm:p-5">
              <div className="flex items-center justify-between gap-1.5">
                <p className="text-xs font-semibold text-stone-500">
                  รายจ่ายทั้งหมด
                </p>
                <ExpenseBagIcon className="h-4 w-4 shrink-0 text-brand-red" />
              </div>
              <p className="mt-1.5 text-xl font-bold tracking-tight text-stone-900 tabular-nums sm:mt-2 sm:text-3xl">
                {formatBaht(summary.totalExpense)}
              </p>
              <p className="mt-1 text-[11px] leading-snug text-stone-500 tabular-nums sm:text-xs">
                จดไว้ {transactions.filter((t) => t.type === "expense").length} รายการ
              </p>
            </div>

            <div
              className={`rounded-2xl border p-4 shadow-xs sm:p-5 ${
                summary.netProfit >= 0
                  ? "border-emerald-200 bg-emerald-50/70"
                  : "border-rose-200 bg-brand-blush/60"
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <p
                  className={`text-xs font-semibold ${
                    summary.netProfit >= 0 ? "text-emerald-900" : "text-brand-red"
                  }`}
                >
                  กำไรสุทธิ
                </p>
                <ProfitIcon
                  className={`h-4 w-4 shrink-0 ${
                    summary.netProfit >= 0 ? "text-emerald-600" : "text-brand-red"
                  }`}
                />
              </div>
              <div className="mt-1.5 flex flex-wrap items-baseline gap-1.5 sm:mt-2 sm:gap-2">
                <p
                  className={`text-xl font-bold tracking-tight tabular-nums sm:text-3xl ${
                    summary.netProfit >= 0 ? "text-emerald-800" : "text-brand-red"
                  }`}
                >
                  {formatBaht(summary.netProfit)}
                </p>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums sm:text-[11px] ${
                    summary.netProfit >= 0
                      ? "bg-emerald-200/80 text-emerald-900"
                      : "bg-rose-200/80 text-brand-red"
                  }`}
                >
                  {summary.profitMarginPercent >= 0 ? "+" : ""}
                  {summary.profitMarginPercent}%
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-stone-600 sm:text-xs">
                หักรายจ่ายแล้ว
              </p>
            </div>

            <div className="rounded-2xl border border-brand-sand bg-white p-4 shadow-xs sm:p-5">
              <div className="flex items-center justify-between gap-1.5">
                <p className="text-xs font-semibold text-stone-500">
                  ต้นทุนวัตถุดิบรวม
                </p>
                <IngredientIcon className="h-4 w-4 shrink-0 text-amber-600" />
              </div>
              <p className="mt-1.5 text-xl font-bold tracking-tight text-stone-900 tabular-nums sm:mt-2 sm:text-3xl">
                {formatBaht(summary.ingredientExpense)}
              </p>
              <p className="mt-1 text-[11px] leading-snug text-stone-500 tabular-nums sm:text-xs">
                ตามสูตร ({summary.totalMenuItemsSold} ชิ้น){" "}
                {formatBaht(summary.estimatedMenuCostTotal)}
              </p>
            </div>
          </div>

          {/* Full-width Dual Bar Chart (shown when > 1 day) */}
          {dailyChart.length > 1 && (
            <div className="rounded-2xl border border-brand-sand bg-white p-4 shadow-xs sm:p-6">
              <div className="flex flex-col gap-3 border-b border-brand-sand pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-stone-900">
                    กราฟรายรับ - รายจ่ายรายวัน
                  </h2>
                  <p className="text-xs text-stone-500">
                    แตะหรือคลิกแท่งวันใดก็ได้เพื่อเจาะดูยอดและจำนวนชิ้นที่ขายได้ของวันนั้น
                  </p>
                </div>

                {highlightedChartDay && (
                  <div className="rounded-xl border border-brand-sand bg-brand-cream/60 px-3 py-2 text-xs tabular-nums">
                    <p className="font-semibold text-stone-900">
                      {formatFullDateTH(highlightedChartDay.date)}
                    </p>
                    <p className="mt-0.5 text-stone-600">
                      รับ{" "}
                      <span className="font-bold text-amber-600">
                        {formatBaht(highlightedChartDay.totalIncome)}
                      </span>{" "}
                      · จ่าย{" "}
                      <span className="font-bold text-brand-red">
                        {formatBaht(highlightedChartDay.totalExpense)}
                      </span>
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-5 overflow-x-auto pb-2">
                <div
                  className="flex h-48 items-end gap-1 sm:h-52 sm:gap-1.5"
                  style={{
                    minWidth:
                      dailyChart.length > 10
                        ? `${dailyChart.length * 36}px`
                        : "100%",
                  }}
                >
                  {dailyChart.map((day) => {
                    const incomeHeight =
                      maxChartValue > 0 && day.totalIncome > 0
                        ? Math.max(8, Math.round((day.totalIncome / maxChartValue) * 100))
                        : 2;
                    const expenseHeight =
                      maxChartValue > 0 && day.totalExpense > 0
                        ? Math.max(8, Math.round((day.totalExpense / maxChartValue) * 100))
                        : 2;
                    const isHighlighted = highlightedChartDay?.date === day.date;

                    return (
                      <button
                        key={day.date}
                        type="button"
                        onMouseEnter={() => setHoveredChartDate(day.date)}
                        onFocus={() => setHoveredChartDate(day.date)}
                        onClick={() => handleDrillDownDay(day.date)}
                        title={`${formatFullDateTH(day.date)} | รับ ${formatBaht(day.totalIncome)} · จ่าย ${formatBaht(day.totalExpense)}`}
                        className={`group flex h-full flex-1 cursor-pointer flex-col items-center justify-end gap-1.5 rounded-lg px-0.5 pt-2 transition focus-visible:outline-none ${
                          isHighlighted
                            ? "bg-brand-cream/70"
                            : "hover:bg-brand-cream/40"
                        }`}
                      >
                        <div className="flex w-full flex-1 items-end justify-center gap-0.5 sm:gap-1">
                          <div
                            style={{ height: `${incomeHeight}%` }}
                            className={`w-2.5 rounded-t-sm transition-all sm:w-3 ${
                              day.totalIncome > 0
                                ? "bg-amber-400 group-hover:bg-amber-500"
                                : "bg-stone-100"
                            }`}
                          />
                          <div
                            style={{ height: `${expenseHeight}%` }}
                            className={`w-2.5 rounded-t-sm transition-all sm:w-3 ${
                              day.totalExpense > 0
                                ? "bg-brand-red group-hover:bg-brand-red-dark"
                                : "bg-stone-100"
                            }`}
                          />
                        </div>

                        <span
                          className={`whitespace-nowrap text-[10px] tabular-nums sm:text-[11px] ${
                            isHighlighted
                              ? "font-bold text-stone-900"
                              : "font-medium text-stone-400"
                          }`}
                        >
                          {formatShortDateTH(day.date)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-center gap-5 border-t border-brand-sand pt-3 text-xs font-medium text-stone-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                  รายรับ
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-brand-red" />
                  รายจ่าย
                </span>
              </div>
            </div>
          )}

          {/* Transactions History Card (Full width, clean scannable rows) */}
          <div className="rounded-2xl border border-brand-sand bg-white p-4 shadow-xs sm:p-6">
            <div className="flex flex-col gap-3 border-b border-brand-sand pb-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-stone-900">
                  รายการรับ–จ่ายในช่วงเวลานี้
                </h2>
                <p className="text-xs text-stone-500">
                  รวมยอดออเดอร์ออนไลน์ที่ดึงอัตโนมัติและรายการที่คุณจดเพิ่ม
                </p>
              </div>

              <div className="inline-flex w-fit rounded-xl bg-brand-cream/80 p-0.5 text-xs">
                {[
                  { key: "all", label: "ทั้งหมด" },
                  { key: "income", label: "รายรับ" },
                  { key: "expense", label: "รายจ่าย" },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setTxFilterType(tab.key)}
                    className={`cursor-pointer rounded-lg px-3 py-1.5 font-semibold transition ${
                      txFilterType === tab.key
                        ? "bg-white text-stone-900 shadow-xs"
                        : "text-stone-500 hover:text-stone-800"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <ul className="mt-2 max-h-72 divide-y divide-brand-sand overflow-y-auto">
              {txFilterType !== "expense" && (
                <li className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold text-stone-900">
                      ออเดอร์ออนไลน์ (ดึงอัตโนมัติ)
                    </p>
                    <p className="text-xs text-stone-500 tabular-nums">
                      {summary.onlineOrderCount} ออเดอร์ที่ยืนยันสลิปแล้วในช่วงที่เลือก
                    </p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold tabular-nums text-emerald-700">
                    +{formatNumberPlain(summary.onlineRevenue)}.-
                  </span>
                </li>
              )}

              {filteredTransactions.length === 0 ? (
                <li className="py-6 text-center text-xs text-stone-500">
                  ยังไม่มีรายการที่จดเพิ่มในช่วงเวลานี้ — กดปุ่ม &ldquo;+ บันทึกรายรับ-รายจ่าย&rdquo; ด้านบนเพื่อเพิ่มได้ทันที
                </li>
              ) : (
                filteredTransactions.map((tx) => {
                  const isIncome = tx.type === "income";
                  return (
                    <li
                      key={tx.id}
                      className="flex items-center justify-between gap-3 py-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-stone-900">
                          {tx.title}
                        </p>
                        <p className="text-xs text-stone-500 tabular-nums">
                          {formatShortDateTH(tx.transactionDate)} · {tx.category} ·{" "}
                          {formatTimeTH(tx.createdAt)}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <span
                          className={`rounded-lg px-2.5 py-1 text-xs font-bold tabular-nums ${
                            isIncome
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-brand-blush text-brand-red"
                          }`}
                        >
                          {isIncome ? "+" : "-"}
                          {formatNumberPlain(tx.amount)}.-
                        </span>
                        <button
                          type="button"
                          disabled={deletingTxId === tx.id}
                          onClick={() => handleDeleteTransaction(tx)}
                          aria-label={`ลบรายการ ${tx.title}`}
                          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-stone-400 transition hover:bg-brand-blush hover:text-brand-red disabled:opacity-50"
                        >
                          <TrashIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  );
                })
              )}
            </ul>
          </div>

          {/* Bottom: Menu Cost & Profit Calculator (Responsive: Mobile Cards + Tablet/Desktop Table) */}
          <div className="overflow-hidden rounded-2xl border border-brand-sand bg-white shadow-xs">
            <div className="space-y-3 border-b border-brand-sand p-4 sm:p-6">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-stone-900">
                    คำนวณต้นทุน &amp; กำไรต่อเมนู
                  </h2>
                  <p className="text-xs text-stone-500">
                    ขายออกรวม{" "}
                    <span className="font-semibold text-stone-700 tabular-nums">
                      {summary.totalMenuItemsSold.toLocaleString("th-TH")} ชิ้น
                    </span>{" "}
                    ในช่วง {formatRangeLabel(overview?.range)}
                  </p>
                </div>

                <div className="w-fit rounded-xl bg-brand-cream/70 px-3 py-1.5 text-xs font-semibold text-stone-700 tabular-nums">
                  กำไรรวมตามสูตร:{" "}
                  <span className="text-emerald-700">
                    {formatBaht(summary.estimatedMenuProfitTotal)}
                  </span>
                </div>
              </div>

              {/* Filter & Search controls (mobile friendly) */}
              <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  {/* Only sold vs All menus toggle */}
                  <div className="inline-flex rounded-xl bg-brand-cream/80 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setOnlySoldMenus(false)}
                      className={`cursor-pointer rounded-lg px-2.5 py-1.5 font-semibold tabular-nums transition ${
                        !onlySoldMenus
                          ? "bg-white text-stone-900 shadow-xs"
                          : "text-stone-500 hover:text-stone-800"
                      }`}
                    >
                      ทั้งหมด ({allMenuCosts.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setOnlySoldMenus(true)}
                      className={`cursor-pointer rounded-lg px-2.5 py-1.5 font-semibold tabular-nums transition ${
                        onlySoldMenus
                          ? "bg-white text-stone-900 shadow-xs"
                          : "text-stone-500 hover:text-stone-800"
                      }`}
                    >
                      เฉพาะที่ขายได้ ({soldMenusCount})
                    </button>
                  </div>

                  {/* Sort mode */}
                  <div className="inline-flex rounded-xl bg-brand-cream/80 p-0.5 text-xs">
                    {[
                      { key: "sold", label: "ขายได้มากสุด" },
                      { key: "profit", label: "กำไรสูงสุด" },
                      { key: "catalog", label: "ตามหมวด" },
                    ].map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setMenuSortBy(opt.key)}
                        className={`cursor-pointer rounded-lg px-2.5 py-1.5 font-semibold transition ${
                          menuSortBy === opt.key
                            ? "bg-white text-stone-900 shadow-xs"
                            : "text-stone-500 hover:text-stone-800"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="relative">
                  <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    value={menuSearch}
                    onChange={(e) => setMenuSearch(e.target.value)}
                    placeholder="ค้นหาชื่อเมนู..."
                    className="w-full rounded-xl border border-stone-200 bg-brand-cream/40 py-2 pl-8 pr-3 text-sm text-stone-800 outline-none placeholder:text-stone-400 focus:border-brand-red focus:bg-white lg:w-52 lg:py-1.5"
                  />
                </div>
              </div>
            </div>

            {filteredMenuCosts.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-stone-500">
                {onlySoldMenus
                  ? "ยังไม่มีเมนูที่ขายได้ในช่วงเวลานี้ (กดเลือก \"ทั้งหมด\" เพื่อกรอกต้นทุน/ชิ้นได้ทันที)"
                  : "ไม่พบเมนูที่ตรงกับคำค้นหา"}
              </div>
            ) : (
              <>
                {/* Mobile Card Layout (< md): Zero horizontal scroll, large touch targets */}
                <div className="divide-y divide-brand-sand md:hidden">
                  {filteredMenuCosts.map((menu) => {
                    const draftRaw =
                      costDrafts[menu.id] !== undefined
                        ? costDrafts[menu.id]
                        : String(menu.costPrice);
                    const parsedCost = Number(draftRaw);
                    const effectiveCost =
                      Number.isFinite(parsedCost) && parsedCost >= 0
                        ? parsedCost
                        : menu.costPrice;
                    const liveProfitPerUnit =
                      Math.round((menu.price - effectiveCost) * 100) / 100;
                    const liveTotalProfit =
                      Math.round(liveProfitPerUnit * menu.soldQuantity * 100) / 100;
                    const isChanged =
                      Number.isFinite(parsedCost) &&
                      parsedCost >= 0 &&
                      parsedCost !== menu.costPrice;
                    const isSavingThis = savingCostMenuId === menu.id;

                    return (
                      <div key={menu.id} className="space-y-3 p-4">
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex min-w-0 items-center gap-2.5">
                            {menu.imageUrl ? (
                              <img
                                src={menu.imageUrl}
                                alt={menu.name}
                                className="h-10 w-10 shrink-0 rounded-lg border border-brand-sand object-cover"
                              />
                            ) : (
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-cream text-stone-400">
                                <MenuFallbackIcon className="h-4 w-4" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-stone-900">
                                {menu.name}
                              </p>
                              {menu.categoryName && (
                                <p className="text-xs text-stone-500">
                                  {menu.categoryName}
                                </p>
                              )}
                            </div>
                          </div>

                          <span
                            className={`shrink-0 rounded-lg px-2 py-0.5 text-xs font-bold tabular-nums ${
                              menu.soldQuantity > 0
                                ? "bg-brand-cream text-stone-900"
                                : "bg-stone-100 text-stone-400"
                            }`}
                          >
                            ขายได้ {menu.soldQuantity} ชิ้น
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 rounded-xl bg-brand-cream/45 px-3 py-2 text-center tabular-nums">
                          <div>
                            <p className="text-[11px] text-stone-500">ราคาขาย</p>
                            <p className="text-sm font-semibold text-stone-900">
                              {formatNumberPlain(menu.price)}.-
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-stone-500">กำไร/ชิ้น</p>
                            <p
                              className={`text-sm font-bold ${
                                liveProfitPerUnit >= 0
                                  ? "text-emerald-700"
                                  : "text-brand-red"
                              }`}
                            >
                              {formatNumberPlain(liveProfitPerUnit)}.-
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-stone-500">กำไรรวม</p>
                            <p
                              className={`text-sm font-bold ${
                                menu.soldQuantity === 0
                                  ? "text-stone-400"
                                  : liveTotalProfit >= 0
                                    ? "text-stone-900"
                                    : "text-brand-red"
                              }`}
                            >
                              {formatNumberPlain(liveTotalProfit)}.-
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <label className="flex flex-1 items-center gap-2 text-xs font-medium text-stone-600">
                            <span className="shrink-0">ต้นทุน/ชิ้น</span>
                            <input
                              type="number"
                              min="0"
                              step="0.5"
                              value={draftRaw}
                              onChange={(e) =>
                                setCostDrafts((prev) => ({
                                  ...prev,
                                  [menu.id]: e.target.value,
                                }))
                              }
                              className="w-full rounded-xl border border-stone-200 bg-brand-cream/40 px-3 py-2 text-right text-sm font-semibold tabular-nums text-stone-900 outline-none focus:border-brand-red focus:bg-white"
                            />
                          </label>

                          <button
                            type="button"
                            disabled={!isChanged || isSavingThis}
                            onClick={() => handleSaveMenuCost(menu)}
                            className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-semibold transition disabled:cursor-not-allowed ${
                              isChanged
                                ? "bg-brand-red text-white hover:bg-brand-red-dark"
                                : "bg-stone-100 text-stone-400"
                            }`}
                          >
                            {isSavingThis ? (
                              <LoadingSpinnerIcon className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <SaveCheckIcon className="h-3.5 w-3.5" />
                            )}
                            <span>บันทึก</span>
                          </button>

                          {menu.costPrice > 0 && (
                            <button
                              type="button"
                              disabled={isSavingThis}
                              onClick={() => handleSaveMenuCost(menu, 0)}
                              aria-label={`รีเซ็ตต้นทุน ${menu.name}`}
                              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-stone-400 transition hover:bg-brand-blush hover:text-brand-red disabled:opacity-50"
                            >
                              <ResetCostIcon className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Tablet & Desktop Table Layout (>= md) */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-brand-sand bg-brand-cream/40 text-xs font-semibold text-stone-500">
                        <th className="px-5 py-3">ชื่อเมนู</th>
                        <th className="px-4 py-3 text-right">ราคาขาย</th>
                        <th className="px-4 py-3 text-right">ต้นทุน/ชิ้น</th>
                        <th className="px-4 py-3 text-right">กำไร/ชิ้น</th>
                        <th className="px-4 py-3 text-right">ขายได้ (ชิ้น)</th>
                        <th className="px-4 py-3 text-right">กำไรรวม</th>
                        <th className="px-5 py-3 text-right">จัดการ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-brand-sand/80">
                      {filteredMenuCosts.map((menu) => {
                        const draftRaw =
                          costDrafts[menu.id] !== undefined
                            ? costDrafts[menu.id]
                            : String(menu.costPrice);
                        const parsedCost = Number(draftRaw);
                        const effectiveCost =
                          Number.isFinite(parsedCost) && parsedCost >= 0
                            ? parsedCost
                            : menu.costPrice;
                        const liveProfitPerUnit =
                          Math.round((menu.price - effectiveCost) * 100) / 100;
                        const liveTotalProfit =
                          Math.round(liveProfitPerUnit * menu.soldQuantity * 100) /
                          100;
                        const isChanged =
                          Number.isFinite(parsedCost) &&
                          parsedCost >= 0 &&
                          parsedCost !== menu.costPrice;
                        const isSavingThis = savingCostMenuId === menu.id;

                        return (
                          <tr
                            key={menu.id}
                            className="transition hover:bg-brand-cream/30"
                          >
                            <td className="px-5 py-3">
                              <div className="flex items-center gap-3">
                                {menu.imageUrl ? (
                                  <img
                                    src={menu.imageUrl}
                                    alt={menu.name}
                                    className="h-10 w-10 shrink-0 rounded-lg border border-brand-sand object-cover"
                                  />
                                ) : (
                                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-cream text-stone-400">
                                    <MenuFallbackIcon className="h-4 w-4" />
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <p className="font-semibold text-stone-900">
                                    {menu.name}
                                  </p>
                                  {menu.categoryName && (
                                    <p className="text-xs text-stone-500">
                                      {menu.categoryName}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>

                            <td className="px-4 py-3 text-right font-semibold tabular-nums text-stone-800">
                              {formatNumberPlain(menu.price)}.-
                            </td>

                            <td className="px-4 py-3 text-right">
                              <input
                                type="number"
                                min="0"
                                step="0.5"
                                value={draftRaw}
                                onChange={(e) =>
                                  setCostDrafts((prev) => ({
                                    ...prev,
                                    [menu.id]: e.target.value,
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" && isChanged) {
                                    e.preventDefault();
                                    handleSaveMenuCost(menu);
                                  }
                                }}
                                aria-label={`ต้นทุนต่อชิ้นของ ${menu.name}`}
                                className="w-24 rounded-lg border border-stone-200 bg-brand-cream/40 px-2.5 py-1.5 text-right text-sm font-semibold tabular-nums text-stone-900 outline-none transition focus:border-brand-red focus:bg-white"
                              />
                            </td>

                            <td
                              className={`px-4 py-3 text-right font-bold tabular-nums ${
                                liveProfitPerUnit >= 0
                                  ? "text-emerald-700"
                                  : "text-brand-red"
                              }`}
                            >
                              {formatNumberPlain(liveProfitPerUnit)}.-
                            </td>

                            <td
                              className={`px-4 py-3 text-right font-semibold tabular-nums ${
                                menu.soldQuantity > 0
                                  ? "text-stone-900"
                                  : "text-stone-300"
                              }`}
                            >
                              {menu.soldQuantity.toLocaleString("th-TH")}
                            </td>

                            <td
                              className={`px-4 py-3 text-right font-bold tabular-nums ${
                                menu.soldQuantity === 0
                                  ? "text-stone-300"
                                  : liveTotalProfit >= 0
                                    ? "text-stone-900"
                                    : "text-brand-red"
                              }`}
                            >
                              {formatNumberPlain(liveTotalProfit)}.-
                            </td>

                            <td className="px-5 py-3 text-right">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  disabled={!isChanged || isSavingThis}
                                  onClick={() => handleSaveMenuCost(menu)}
                                  title="บันทึกต้นทุนเมนูนี้"
                                  className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed ${
                                    isChanged
                                      ? "bg-brand-red text-white hover:bg-brand-red-dark"
                                      : "bg-stone-100 text-stone-400"
                                  }`}
                                >
                                  {isSavingThis ? (
                                    <LoadingSpinnerIcon className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <SaveCheckIcon className="h-3.5 w-3.5" />
                                  )}
                                  <span>บันทึก</span>
                                </button>

                                {menu.costPrice > 0 && (
                                  <button
                                    type="button"
                                    disabled={isSavingThis}
                                    onClick={() => handleSaveMenuCost(menu, 0)}
                                    title="รีเซ็ตต้นทุนเป็น 0"
                                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-stone-400 transition hover:bg-brand-blush hover:text-brand-red disabled:opacity-50"
                                  >
                                    <ResetCostIcon className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {/* Modal: Record Income or Expense (Option A) */}
      {isRecordModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="บันทึกรายรับ-รายจ่าย"
          onClick={() => setIsRecordModalOpen(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between border-b border-brand-sand px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-stone-900">
                  บันทึกรายรับ - รายจ่าย
                </h2>
                <p className="text-xs text-stone-500">
                  สลับบันทึกได้ทั้งรายจ่ายซื้อของและรายรับนอกระบบ
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsRecordModalOpen(false)}
                aria-label="ปิดหน้าต่างบันทึก"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-stone-100 text-stone-600 transition hover:bg-stone-200"
              >
                <CloseIcon className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitRecord} className="space-y-4 p-5">
              {/* Expense / Income switcher */}
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-brand-cream/80 p-1">
                <button
                  type="button"
                  onClick={() => handleSwitchRecordType("expense")}
                  className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-bold transition ${
                    recordType === "expense"
                      ? "bg-brand-red text-white shadow-xs"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  <MinusIcon className="h-3.5 w-3.5" />
                  <span>รายจ่าย (ซื้อของ)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchRecordType("income")}
                  className={`inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-bold transition ${
                    recordType === "income"
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  <PlusIcon className="h-3.5 w-3.5" />
                  <span>รายรับ (ยอดขาย)</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="modal-record-date"
                    className="mb-1 block text-xs font-medium text-stone-600"
                  >
                    วันที่
                  </label>
                  <input
                    id="modal-record-date"
                    type="date"
                    required
                    value={recordForm.transactionDate}
                    onChange={(e) =>
                      setRecordForm((prev) => ({
                        ...prev,
                        transactionDate: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-stone-200 bg-brand-cream/40 px-3 py-2.5 text-sm font-medium tabular-nums text-stone-800 outline-none focus:border-brand-red focus:bg-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="modal-record-category"
                    className="mb-1 block text-xs font-medium text-stone-600"
                  >
                    {recordType === "income" ? "ช่องทางขาย" : "หมวดหมู่"}
                  </label>
                  <select
                    id="modal-record-category"
                    value={recordForm.category}
                    onChange={(e) =>
                      setRecordForm((prev) => ({
                        ...prev,
                        category: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-stone-200 bg-brand-cream/40 px-3 py-2.5 text-sm font-medium text-stone-800 outline-none focus:border-brand-red focus:bg-white"
                  >
                    {activeCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="modal-record-title"
                  className="mb-1 block text-xs font-medium text-stone-600"
                >
                  {recordType === "income" ? "รายการ / หมายเหตุ" : "รายการที่ซื้อ"}
                </label>
                <input
                  ref={recordTitleInputRef}
                  id="modal-record-title"
                  type="text"
                  required
                  maxLength={200}
                  value={recordForm.title}
                  onChange={(e) =>
                    setRecordForm((prev) => ({
                      ...prev,
                      title: e.target.value,
                    }))
                  }
                  placeholder={
                    recordType === "income"
                      ? "เช่น ยอดขายหน้าร้านรอบเย็น"
                      : "เช่น น้ำมันพืช 2 ขวด / เฟรนช์ฟรายส์"
                  }
                  className="w-full rounded-xl border border-stone-200 bg-brand-cream/40 px-3 py-2.5 text-sm text-stone-800 outline-none placeholder:text-stone-400 focus:border-brand-red focus:bg-white"
                />
              </div>

              <div>
                <label
                  htmlFor="modal-record-amount"
                  className="mb-1 block text-xs font-medium text-stone-600"
                >
                  จำนวนเงิน (บาท)
                </label>
                <input
                  id="modal-record-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={recordForm.amount}
                  onChange={(e) =>
                    setRecordForm((prev) => ({
                      ...prev,
                      amount: e.target.value,
                    }))
                  }
                  placeholder={recordType === "income" ? "เช่น 980" : "เช่น 850"}
                  className="w-full rounded-xl border border-stone-200 bg-brand-cream/40 px-3 py-2.5 text-sm font-semibold tabular-nums text-stone-900 outline-none focus:border-brand-red focus:bg-white"
                />
              </div>

              {modalError && (
                <p className="rounded-xl bg-brand-blush px-3 py-2 text-xs font-semibold text-brand-red">
                  {modalError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsRecordModalOpen(false)}
                  className="cursor-pointer rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submittingRecord}
                  className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none ${
                    recordType === "income"
                      ? "bg-emerald-600 hover:bg-emerald-700"
                      : "bg-brand-red hover:bg-brand-red-dark"
                  }`}
                >
                  {submittingRecord ? (
                    <LoadingSpinnerIcon className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircleIcon className="h-4 w-4" />
                  )}
                  <span>
                    {recordType === "income" ? "บันทึกรายรับ" : "บันทึกรายจ่าย"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
