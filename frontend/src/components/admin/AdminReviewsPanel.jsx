"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle as AlertCircleIcon,
  ChevronLeft as PrevIcon,
  ChevronRight as NextIcon,
  ExternalLink as ExternalLinkIcon,
  MessageSquareText as CommentIcon,
  RefreshCw as RefreshIcon,
  Search as SearchIcon,
  Star as StarIcon,
  X as CloseIcon,
} from "lucide-react";
import { fetchAdminReviews } from "@/services/adminReviewService";
import { markAdminReviewsSeen } from "@/services/adminSidebarService";
import { formatQueueCode } from "@/services/orderService";

const RATING_FILTER_OPTIONS = [
  { key: "all", label: "ทั้งหมด" },
  { key: "5", label: "5 ดาว" },
  { key: "4", label: "4 ดาว" },
  { key: "3", label: "3 ดาว" },
  { key: "2", label: "2 ดาว" },
  { key: "1", label: "1 ดาว" },
];

const PAGE_LIMIT = 20;

function formatDateTimeTH(isoString) {
  if (!isoString) return "-";
  try {
    return new Intl.DateTimeFormat("th-TH", {
      timeZone: "Asia/Bangkok",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(isoString));
  } catch {
    return "-";
  }
}

function formatPriceTHB(amount) {
  return `฿${Number(amount || 0).toLocaleString("th-TH")}`;
}

function StarRatingRow({ rating, size = "sm" }) {
  const iconClass = size === "lg" ? "h-5 w-5" : "h-4 w-4";
  return (
    <div
      className="inline-flex items-center gap-0.5"
      aria-label={`คะแนน ${rating} จาก 5 ดาว`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <StarIcon
          key={star}
          className={`${iconClass} ${
            star <= Math.round(rating)
              ? "fill-amber-400 text-amber-500"
              : "fill-stone-100 text-stone-300"
          }`}
        />
      ))}
    </div>
  );
}

export default function AdminReviewsPanel() {
  const [selectedRating, setSelectedRating] = useState("all");
  const [onlyWithComment, setOnlyWithComment] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);

  const [summary, setSummary] = useState({
    totalReviews: 0,
    avgRating: 0,
    withCommentCount: 0,
    positiveCount: 0,
    positivePercent: 0,
    breakdown: [5, 4, 3, 2, 1].map((star) => ({
      rating: star,
      count: 0,
      percent: 0,
    })),
  });
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: PAGE_LIMIT,
    totalPages: 1,
  });
  const [reviews, setReviews] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const requestSeqRef = useRef(0);
  const cacheRef = useRef(new Map());

  const loadReviews = useCallback(
    async ({ silent = false, bypassCache = false } = {}) => {
      const cacheKey = `${selectedRating}|${onlyWithComment ? "1" : "0"}|${appliedSearch}|${page}`;

      if (bypassCache) {
        cacheRef.current.clear();
      } else if (cacheRef.current.has(cacheKey)) {
        const cached = cacheRef.current.get(cacheKey);
        requestSeqRef.current += 1;
        setSummary(cached.summary);
        setPagination(cached.pagination);
        setReviews(cached.reviews);
        setErrorMessage("");
        setLoading(false);
        setRefreshing(false);
        return;
      }

      const seq = ++requestSeqRef.current;

      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        const data = await fetchAdminReviews({
          rating: selectedRating,
          hasComment: onlyWithComment,
          search: appliedSearch,
          page,
          limit: PAGE_LIMIT,
        });

        if (seq !== requestSeqRef.current) return;

        // Keep cache bounded to 30 filter combinations
        if (cacheRef.current.size >= 30) {
          const oldestKey = cacheRef.current.keys().next().value;
          cacheRef.current.delete(oldestKey);
        }
        cacheRef.current.set(cacheKey, data);

        setSummary(data.summary);
        setPagination(data.pagination);
        setReviews(data.reviews);
        setErrorMessage("");

        if (
          selectedRating === "all" &&
          !onlyWithComment &&
          !appliedSearch &&
          page === 1 &&
          data.reviews?.[0]
        ) {
          const latestTs =
            data.reviews[0].reviewedAt || data.reviews[0].createdAt;
          if (latestTs) {
            markAdminReviewsSeen(latestTs);
          }
        }
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        setErrorMessage(
          err?.message || "ไม่สามารถโหลดรายการรีวิวได้ กรุณาลองใหม่อีกครั้ง"
        );
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [selectedRating, onlyWithComment, appliedSearch, page]
  );

  useEffect(() => {
    loadReviews({ silent: false, bypassCache: false });
  }, [loadReviews]);

  function handleSelectRating(ratingKey) {
    setSelectedRating(ratingKey);
    setPage(1);
  }

  function handleToggleOnlyComment() {
    setOnlyWithComment((prev) => !prev);
    setPage(1);
  }

  function handleSearchSubmit(event) {
    event.preventDefault();
    const nextSearch = searchInput.trim();
    setPage(1);
    if (nextSearch === appliedSearch) {
      loadReviews({ silent: true, bypassCache: true });
      return;
    }
    setAppliedSearch(nextSearch);
  }

  function handleClearSearch() {
    setSearchInput("");
    if (appliedSearch !== "") {
      setAppliedSearch("");
      setPage(1);
    }
  }

  return (
    <section className="space-y-5 sm:space-y-6">
      {/* Page header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-4xl">
            รีวิวจากลูกค้า
          </h1>
          <p className="mt-1 text-sm text-stone-600 sm:text-base">
            ติดตามคะแนนดาวและฟีดแบ็กจากลูกค้าหลังจัดส่งสำเร็จ เพื่อพัฒนาเมนูและบริการ
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadReviews({ silent: true, bypassCache: true })}
          disabled={loading || refreshing}
          className="inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-xl border border-brand-sand bg-white px-3.5 py-2 text-sm font-semibold text-stone-700 shadow-xs transition hover:border-brand-red/40 hover:bg-brand-blush/50 hover:text-brand-red disabled:opacity-60"
        >
          <RefreshIcon
            className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
          />
          <span>รีเฟรช</span>
        </button>
      </div>

      {/* Rating Summary Overview */}
      {loading && summary.totalReviews === 0 ? (
        <div
          aria-busy="true"
          className="grid grid-cols-1 gap-4 lg:grid-cols-3"
        >
          <div className="h-44 animate-pulse rounded-2xl border border-brand-sand bg-white" />
          <div className="h-44 animate-pulse rounded-2xl border border-brand-sand bg-white lg:col-span-2" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Left: Overall Score */}
          <div className="flex flex-col justify-between rounded-2xl border border-brand-sand bg-white p-5 shadow-xs sm:p-6">
            <div>
              <p className="text-xs font-semibold text-stone-500">
                คะแนนรีวิวเฉลี่ยทั้งหมด
              </p>
              <div className="mt-2 flex items-baseline gap-2 tabular-nums">
                <span className="text-4xl font-bold tracking-tight text-stone-900 sm:text-5xl">
                  {summary.totalReviews > 0
                    ? summary.avgRating.toFixed(1)
                    : "0.0"}
                </span>
                <span className="text-sm font-medium text-stone-400">/ 5.0</span>
              </div>
              <div className="mt-2">
                <StarRatingRow rating={summary.avgRating} size="lg" />
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-brand-sand pt-3.5 text-xs text-stone-600 tabular-nums">
              <span>
                ทั้งหมด{" "}
                <strong className="font-semibold text-stone-900">
                  {summary.totalReviews}
                </strong>{" "}
                รีวิว
              </span>
              <span>
                พึงพอใจ (4–5 ดาว){" "}
                <strong className="font-semibold text-emerald-700">
                  {summary.positivePercent}%
                </strong>
              </span>
              <span>
                มีข้อความ{" "}
                <strong className="font-semibold text-stone-900">
                  {summary.withCommentCount}
                </strong>
              </span>
            </div>
          </div>

          {/* Right: 5 -> 1 Star Distribution (clickable to filter!) */}
          <div className="rounded-2xl border border-brand-sand bg-white p-5 shadow-xs lg:col-span-2 sm:p-6">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-stone-900">
                สัดส่วนคะแนนแต่ละระดับดาว
              </h2>
              <span className="text-xs text-stone-500">
                คลิกแถวดาวเพื่อกรองดูรีวิว
              </span>
            </div>

            <div className="space-y-2">
              {summary.breakdown.map((row) => {
                const isSelected = selectedRating === String(row.rating);
                return (
                  <button
                    key={row.rating}
                    type="button"
                    onClick={() =>
                      handleSelectRating(isSelected ? "all" : String(row.rating))
                    }
                    className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-1.5 text-left transition ${
                      isSelected
                        ? "bg-brand-blush/70 ring-1 ring-brand-red/30"
                        : "hover:bg-brand-cream/70"
                    }`}
                  >
                    <span className="inline-flex w-14 shrink-0 items-center gap-1 text-xs font-semibold tabular-nums text-stone-800">
                      <span>{row.rating}</span>
                      <StarIcon className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                    </span>

                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-stone-100">
                      <div
                        style={{
                          width:
                            row.count > 0
                              ? `${Math.max(4, row.percent)}%`
                              : "0%",
                        }}
                        className={`h-full rounded-full transition-all duration-200 ${
                          isSelected ? "bg-brand-red" : "bg-amber-400"
                        }`}
                      />
                    </div>

                    <span className="w-20 shrink-0 text-right text-xs font-medium tabular-nums text-stone-600">
                      {row.count} ({row.percent}%)
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Filters & Search Toolbar */}
      <div className="space-y-3 rounded-2xl border border-brand-sand bg-white p-3.5 shadow-xs sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="tablist"
            aria-label="กรองตามระดับดาว"
            className="flex flex-wrap gap-1.5"
          >
            {RATING_FILTER_OPTIONS.map((opt) => {
              const isSelected = selectedRating === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleSelectRating(opt.key)}
                  className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                    isSelected
                      ? "bg-brand-red text-white shadow-xs"
                      : "bg-brand-cream/70 text-stone-700 hover:bg-brand-cream hover:text-stone-900"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleToggleOnlyComment}
            aria-pressed={onlyWithComment}
            className={`inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
              onlyWithComment
                ? "border-brand-red bg-brand-blush/70 text-brand-red"
                : "border-stone-200 bg-white text-stone-700 hover:bg-brand-cream/70"
            }`}
          >
            <CommentIcon className="h-4 w-4" />
            <span>เฉพาะที่มีคอมเมนต์</span>
          </button>
        </div>

        <form
          onSubmit={handleSearchSubmit}
          className="flex items-center gap-2"
        >
          <div className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="ค้นหาชื่อลูกค้า, ข้อความรีวิว, หรือเลขคิว..."
              className="w-full rounded-xl border border-stone-200 bg-brand-cream/40 py-2.5 pl-10 pr-9 text-sm text-stone-800 outline-none placeholder:text-stone-400 focus:border-brand-red focus:bg-white"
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
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl bg-brand-red px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-red-dark disabled:opacity-60"
          >
            <SearchIcon className="h-4 w-4" />
            <span>ค้นหา</span>
          </button>
        </form>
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
            onClick={() => loadReviews({ silent: false, bypassCache: true })}
            className="cursor-pointer rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-brand-red shadow-xs hover:bg-rose-50"
          >
            ลองใหม่
          </button>
        </div>
      )}

      {/* Reviews List */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-40 animate-pulse rounded-2xl border border-brand-sand bg-white p-5"
            />
          ))}
        </div>
      ) : reviews.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-white/80 px-6 py-14 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-cream text-amber-500">
            <StarIcon className="h-6 w-6" />
          </div>
          <h2 className="mt-3.5 text-base font-semibold text-stone-900">
            ยังไม่มีรีวิวในเงื่อนไขที่เลือก
          </h2>
          <p className="mt-1 max-w-md text-sm text-stone-500">
            {appliedSearch || selectedRating !== "all" || onlyWithComment
              ? "ลองล้างตัวกรองหรือเปลี่ยนระดับดาวเพื่อดูรีวิวทั้งหมด"
              : "เมื่อลูกค้าให้คะแนนหลังได้รับอาหารแล้ว รีวิวจะแสดงที่นี่โดยอัตโนมัติ"}
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {reviews.map((review) => (
              <article
                key={review.id}
                className="flex flex-col justify-between rounded-2xl border border-brand-sand bg-white p-5 shadow-xs"
              >
                <div className="space-y-3">
                  {/* Top row: Rating + Meta */}
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <StarRatingRow rating={review.rating} />
                        <span className="text-xs font-bold tabular-nums text-stone-700">
                          {review.rating}.0
                        </span>
                      </div>
                      <p className="mt-1 text-base font-semibold text-stone-900">
                        {review.customerName}
                      </p>
                    </div>

                    <div className="text-right text-xs text-stone-500 tabular-nums">
                      <p className="font-semibold text-stone-700">
                        คิว #{formatQueueCode(review.queueNumber)} ·{" "}
                        {formatPriceTHB(review.totalAmount)}
                      </p>
                      <p className="mt-0.5">{formatDateTimeTH(review.reviewedAt)}</p>
                    </div>
                  </div>

                  {/* Comment text */}
                  {review.comment ? (
                    <p className="rounded-xl bg-brand-cream/65 px-3.5 py-2.5 text-sm leading-relaxed text-stone-800">
                      “{review.comment}”
                    </p>
                  ) : (
                    <p className="text-xs italic text-stone-400">
                      ลูกค้าให้คะแนนดาวโดยไม่ได้พิมพ์ข้อความเพิ่มเติม
                    </p>
                  )}
                </div>

                {/* Ordered items tags + link */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-brand-sand pt-3">
                  <div className="flex flex-wrap gap-1.5">
                    {review.items.map((item) => (
                      <span
                        key={item.id}
                        className="rounded-lg bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-700 tabular-nums"
                      >
                        {item.itemName} ×{item.quantity}
                      </span>
                    ))}
                  </div>

                  <Link
                    href={`/orders/${review.trackingToken}`}
                    target="_blank"
                    className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-stone-500 transition hover:text-brand-red"
                  >
                    <span>ดูบิล</span>
                    <ExternalLinkIcon className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </article>
            ))}
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-sand bg-white px-4 py-3 text-xs text-stone-600 shadow-xs sm:text-sm">
              <span className="tabular-nums">
                แสดงหน้า {pagination.page} จาก {pagination.totalPages} (ทั้งหมด{" "}
                {pagination.total} รีวิว)
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-stone-200 px-3 py-1.5 font-semibold text-stone-700 transition hover:bg-brand-cream disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <PrevIcon className="h-4 w-4" />
                  <span>ก่อนหน้า</span>
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages || loading}
                  onClick={() =>
                    setPage((p) => Math.min(pagination.totalPages, p + 1))
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-stone-200 px-3 py-1.5 font-semibold text-stone-700 transition hover:bg-brand-cream disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <span>ถัดไป</span>
                  <NextIcon className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
