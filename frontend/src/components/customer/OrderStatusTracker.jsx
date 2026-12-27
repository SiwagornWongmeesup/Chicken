"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft as ArrowLeftIcon,
  Bike as DeliveryIcon,
  Check as CheckIcon,
  CheckCircle2 as CheckCircleIcon,
  ChefHat as ChefHatIcon,
  Clock as ClockIcon,
  Copy as CopyIcon,
  MapPin as MapPinIcon,
  MessageCircle as MessageCircleIcon,
  PackageCheck as PackageCheckIcon,
  Phone as PhoneIcon,
  RefreshCw as RefreshIcon,
  Star as StarIcon,
  User as UserIcon,
  XCircle as CancelIcon,
} from "lucide-react";
import { formatQueueCode, submitOrderReview } from "@/services/orderService";
import {
  DEFAULT_SHOP_SETTINGS,
  formatSelectedOptionsSummary,
  ORDER_STATUS_META,
} from "@/services/shopService";

const STATUS_STEPS = [
  {
    key: "pending",
    label: "รอตรวจสอบยอดเงิน",
    activeText: "ร้านได้รับสลิปแล้ว กำลังตรวจสอบยอดโอน",
  },
  {
    key: "preparing",
    label: "กำลังทำออเดอร์",
    activeText: "แม่ค้ากำลังทอดและจัดเตรียมเมนูให้คุณร้อนๆ",
  },
  {
    key: "ready",
    label: "ทำเสร็จ / รอจัดส่ง",
    activeText: "อาหารทำเสร็จเรียบร้อย เตรียมส่งมอบให้คนส่ง",
  },
  {
    key: "delivering",
    label: "กำลังจัดส่ง",
    activeText: "กำลังนำส่งถึงที่อยู่ของคุณ",
  },
  {
    key: "completed",
    label: "จัดส่งสำเร็จ",
    activeText: "ส่งมอบเรียบร้อยแล้ว ขอบคุณที่อุดหนุนนะครับ",
  },
];

function formatTimeOnlyTH(isoString) {
  if (!isoString) return "";
  try {
    return new Intl.DateTimeFormat("th-TH", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(isoString));
  } catch {
    return "";
  }
}

function StatusHeroIcon({ status }) {
  switch (status) {
    case "pending":
      return (
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-800 ring-1 ring-amber-300">
          <ClockIcon className="h-7 w-7" />
        </div>
      );
    case "preparing":
      return (
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-blush text-brand-red ring-1 ring-rose-300">
          <ChefHatIcon className="h-7 w-7" />
        </div>
      );
    case "ready":
      return (
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-sky-100 text-sky-800 ring-1 ring-sky-300">
          <PackageCheckIcon className="h-7 w-7" />
        </div>
      );
    case "delivering":
      return (
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300">
          <DeliveryIcon className="h-7 w-7" />
        </div>
      );
    case "completed":
      return (
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-700 text-white shadow-sm">
          <CheckCircleIcon className="h-8 w-8" />
        </div>
      );
    case "cancelled":
    default:
      return (
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-blush text-brand-red ring-1 ring-rose-300">
          <CancelIcon className="h-8 w-8" />
        </div>
      );
  }
}

export default function OrderStatusTracker({
  order,
  shop = DEFAULT_SHOP_SETTINGS,
  myOrders = [],
  lastUpdatedAt,
  onRefresh,
}) {
  const isCancelled = order.status === "cancelled";
  const isCompleted = order.status === "completed";
  const currentStepIndex = STATUS_STEPS.findIndex((step) => step.key === order.status);
  const statusMeta = ORDER_STATUS_META[order.status] || ORDER_STATUS_META.pending;
  const isInKitchenQueue = order.status === "pending" || order.status === "preparing";

  const [rating, setRating] = useState(order.review?.rating || 5);
  const [comment, setComment] = useState(order.review?.comment || "");
  const [reviewSubmitted, setReviewSubmitted] = useState(Boolean(order.review));
  const [reviewError, setReviewError] = useState("");
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  // Sync review state when order refreshes
  useEffect(() => {
    setRating(order.review?.rating || 5);
    setComment(order.review?.comment || "");
    setReviewSubmitted(Boolean(order.review));
  }, [order.trackingToken, order.review]);

  const handleCopyTrackingLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      // Fallback: silent ignore if clipboard unavailable
    }
  };

  const handleSubmitReview = async (event) => {
    event.preventDefault();
    setReviewError("");
    try {
      setIsSubmittingReview(true);
      await submitOrderReview(order.trackingToken, { rating, comment });
      setReviewSubmitted(true);
      onRefresh();
    } catch (err) {
      setReviewError(err?.message || "ไม่สามารถส่งรีวิวได้");
    } finally {
      setIsSubmittingReview(false);
    }
  };

  return (
    <main className="min-h-screen bg-brand-cream pb-14">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 bg-brand-red text-white shadow-xs">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link
            href="/"
            className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-white hover:text-rose-100"
          >
            <ArrowLeftIcon className="h-4 w-4" />
            กลับหน้าเมนู
          </Link>

          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/25"
          >
            <RefreshIcon className="h-3.5 w-3.5" />
            รีเฟรชสถานะ
          </button>
        </div>
      </header>

      {/* Responsive 2-column layout on Desktop (lg:), stacked on Mobile */}
      <div className="mx-auto max-w-5xl px-4 pt-5 sm:px-6 sm:pt-6">
        {/* Multi-order Switcher (only shown when this device has >1 order) */}
        {myOrders.length > 1 && (
          <nav
            aria-label="สลับดูออเดอร์ของคุณ"
            className="mb-4 rounded-2xl border border-rose-200/70 bg-white px-4 py-3 shadow-xs"
          >
            <p className="text-xs font-bold text-stone-700">
              ออเดอร์ของคุณ ({myOrders.length} ใบ) · แตะเพื่อสลับดู
            </p>
            <div className="mt-2 flex gap-2 overflow-x-auto pb-0.5">
              {myOrders.map((item) => {
                const isCurrent = item.trackingToken === order.trackingToken;
                const itemMeta =
                  ORDER_STATUS_META[item.status] || ORDER_STATUS_META.pending;
                return (
                  <Link
                    key={item.trackingToken}
                    href={`/orders/${item.trackingToken}`}
                    aria-current={isCurrent ? "page" : undefined}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                      isCurrent
                        ? "bg-brand-red text-white shadow-xs"
                        : "bg-brand-cream text-stone-800 ring-1 ring-rose-200/80 hover:bg-rose-50"
                    }`}
                  >
                    <span className="font-bold tabular-nums">
                      #{formatQueueCode(item.queueNumber)}
                    </span>
                    <span className={isCurrent ? "text-rose-200" : "text-stone-300"}>
                      |
                    </span>
                    <span>{itemMeta.shortLabel}</span>
                  </Link>
                );
              })}
            </div>
          </nav>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          {/* Left Column (5 cols): Status Hero + Queue Box + Review Card */}
          <div className="space-y-4 lg:sticky lg:top-20 lg:col-span-5">
            <section className="overflow-hidden rounded-3xl border border-rose-200/70 bg-white text-center shadow-xs">
              <div className="px-5 pt-6 pb-6">
                <StatusHeroIcon status={order.status} />

                <h1 className="mt-3 text-xl font-bold text-stone-900">
                  {statusMeta.heroTitle}
                </h1>
                <p className="mt-1 text-sm text-stone-600">
                  {isCancelled && order.cancelReason
                    ? `เหตุผล: ${order.cancelReason}`
                    : statusMeta.heroSubtitle}
                </p>

                {/* Unified Queue Ticket Card (number + live queue ahead + timestamp) */}
                <div className="mt-4 overflow-hidden rounded-2xl border border-rose-200/70 bg-brand-cream">
                  <div className="px-4 pt-4 pb-3.5">
                    <p className="text-xs font-medium text-stone-600">หมายเลขคิวของคุณ</p>
                    <p className="mt-0.5 text-4xl font-bold tracking-tight tabular-nums text-brand-red">
                      #{formatQueueCode(order.queueNumber)}
                    </p>
                  </div>

                  {(isInKitchenQueue || lastUpdatedAt) && (
                    <div className="space-y-1 border-t border-rose-200/60 bg-white/70 px-4 py-3 text-xs sm:text-sm">
                      {isInKitchenQueue && (
                        <p className="font-semibold text-stone-800">
                          {order.queuesAhead > 0 ? (
                            <>
                              มีคิวก่อนหน้าคุณ{" "}
                              <span className="font-bold tabular-nums text-brand-red">
                                {order.queuesAhead} คิว
                              </span>
                            </>
                          ) : (
                            <span className="font-bold text-line-green">
                              ถึงคิวออเดอร์ของคุณแล้ว!
                            </span>
                          )}
                        </p>
                      )}
                      {lastUpdatedAt && (
                        <p className="text-xs font-normal tabular-nums text-stone-500">
                          อัปเดตล่าสุด {formatTimeOnlyTH(lastUpdatedAt)} น.
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Copy tracking link for guest users / LINE WebView */}
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyTrackingLink}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-800 transition hover:bg-stone-50"
                  >
                    {linkCopied ? (
                      <>
                        <CheckIcon className="h-3.5 w-3.5 text-emerald-700" />
                        คัดลอกลิงก์เช็กคิวแล้ว
                      </>
                    ) : (
                      <>
                        <CopyIcon className="h-3.5 w-3.5" />
                        คัดลอกลิงก์เช็กคิว
                      </>
                    )}
                  </button>
                </div>
              </div>
            </section>

            {/* Always-available LINE Support Card (especially critical when cancelled!) */}
            <section className="rounded-3xl border border-rose-200/70 bg-white p-5 text-center shadow-xs">
              <p className="text-sm font-bold text-stone-900">
                {isCancelled
                  ? "ต้องการตรวจสอบยอดโอนหรือขอคืนเงิน?"
                  : "มีคำถามหรืออยากแจ้งเพิ่มเติมกับร้าน?"}
              </p>
              <p className="mt-1 text-xs text-stone-600">
                แจ้งเลขคิว #{formatQueueCode(order.queueNumber)} ทาง LINE ร้านได้ตลอดครับ
              </p>
              <a
                href={shop.lineOaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-line-green px-6 py-2.5 text-sm font-bold text-white shadow-xs transition hover:brightness-95"
              >
                <MessageCircleIcon className="h-4 w-4" />
                ทักไลน์ร้าน
              </a>
            </section>

            {/* Review Card (shown when completed) */}
            {isCompleted && (
              <section className="rounded-3xl border border-rose-200/70 bg-white p-5 text-center shadow-xs">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-amber-100 text-amber-600">
                  <StarIcon className="h-6 w-6 fill-amber-500 text-amber-500" />
                </div>
                <h2 className="mt-2 text-base font-bold text-stone-900">
                  ให้คะแนนรีวิวกันหน่อยนะคะ
                </h2>
                <p className="mt-0.5 text-xs text-stone-600">
                  อาหารและการจัดส่งครั้งนี้เป็นอย่างไรบ้าง?
                </p>

                {reviewSubmitted ? (
                  <div className="mt-4 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-200">
                    <CheckCircleIcon className="mx-auto mb-1 h-6 w-6 text-emerald-700" />
                    ขอบคุณสำหรับรีวิว {rating} ดาวนะคะ
                    {comment && (
                      <p className="mt-1 text-xs font-normal text-stone-700">
                        “{comment}”
                      </p>
                    )}
                  </div>
                ) : (
                  <form onSubmit={handleSubmitReview} className="mt-4 space-y-3">
                    <div
                      role="radiogroup"
                      aria-label="คะแนนความพึงพอใจ"
                      className="flex items-center justify-center gap-1"
                    >
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          role="radio"
                          aria-checked={star === rating}
                          onClick={() => setRating(star)}
                          aria-label={`ให้ ${star} ดาว`}
                          className="flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-amber-50"
                        >
                          <StarIcon
                            className={`h-7 w-7 ${
                              star <= rating
                                ? "fill-amber-400 text-amber-500"
                                : "text-stone-300"
                            }`}
                          />
                        </button>
                      ))}
                    </div>

                    <textarea
                      rows={2}
                      aria-label="ความคิดเห็นเพิ่มเติม"
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="ความคิดเห็นเพิ่มเติม..."
                      className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-500 focus:border-brand-red focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-100"
                    />

                    {reviewError && (
                      <p role="alert" className="text-xs font-semibold text-brand-red">
                        {reviewError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={isSubmittingReview}
                      className="w-full rounded-full bg-brand-red py-3 text-sm font-bold text-white shadow-xs transition hover:bg-brand-red-dark disabled:opacity-60"
                    >
                      {isSubmittingReview ? "กำลังส่งรีวิว..." : "ส่งรีวิว"}
                    </button>
                  </form>
                )}
              </section>
            )}
          </div>

          {/* Right Column (7 cols): Single Vertical Timeline + Order Details + Slip */}
          <div className="space-y-4 lg:col-span-7">
            {!isCancelled && (
              <section className="rounded-3xl border border-rose-200/70 bg-white p-5 shadow-xs sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-5">
                  <h2 className="flex items-center gap-2 text-base font-bold text-stone-900">
                    <DeliveryIcon className="h-5 w-5 text-brand-red" />
                    ติดตามสถานะออเดอร์
                  </h2>
                  <span className="text-xs font-medium tabular-nums text-stone-500">
                    ขั้นที่ {Math.min(Math.max(currentStepIndex + 1, 1), STATUS_STEPS.length)}{" "}
                    จาก {STATUS_STEPS.length}
                  </span>
                </div>

                {/* Single clean vertical timeline with adaptive flex-1 connector lines */}
                <ol className="space-y-0">
                  {STATUS_STEPS.map((step, index) => {
                    const isDone = index < currentStepIndex || isCompleted;
                    const isCurrent = index === currentStepIndex && !isCompleted;
                    const stepTime =
                      order.statusTimestamps?.[step.key] ||
                      (step.key === "pending" ? order.createdAt : null);
                    const formattedStepTime =
                      (isDone || isCurrent) && stepTime ? formatTimeOnlyTH(stepTime) : "";
                    const isLast = index === STATUS_STEPS.length - 1;

                    return (
                      <li
                        key={step.key}
                        aria-current={isCurrent ? "step" : undefined}
                        className="flex gap-3.5"
                      >
                        <div className="flex flex-col items-center">
                          <div
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                              isDone
                                ? "bg-emerald-700 text-white"
                                : isCurrent
                                  ? "bg-brand-red text-white ring-4 ring-brand-blush"
                                  : "bg-stone-200 text-stone-600"
                            }`}
                          >
                            {isDone ? (
                              <CheckIcon className="h-4 w-4 stroke-[3]" />
                            ) : isCurrent && step.key === "delivering" ? (
                              <DeliveryIcon className="h-4 w-4" />
                            ) : (
                              <span className="text-xs font-bold tabular-nums">
                                {index + 1}
                              </span>
                            )}
                          </div>

                          {!isLast && (
                            <span
                              className={`my-1 w-0.5 flex-1 min-h-7 ${
                                isDone ? "bg-emerald-700" : "bg-stone-200"
                              }`}
                            />
                          )}
                        </div>

                        <div className={`min-w-0 flex-1 ${isLast ? "pb-0" : "pb-5"} pt-0.5`}>
                          <div className="flex items-baseline justify-between gap-2">
                            <p
                              className={`text-sm font-bold ${
                                isCurrent
                                  ? "text-brand-red"
                                  : isDone
                                    ? "text-stone-900"
                                    : "text-stone-500"
                              }`}
                            >
                              {step.label}
                            </p>

                            {formattedStepTime && (
                              <time
                                dateTime={stepTime}
                                className={`shrink-0 text-xs tabular-nums ${
                                  isCurrent
                                    ? "font-semibold text-stone-600"
                                    : "font-medium text-stone-500"
                                }`}
                              >
                                {formattedStepTime} น.
                              </time>
                            )}
                          </div>

                          {isCurrent && (
                            <p className="mt-0.5 text-xs text-stone-700">{step.activeText}</p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </section>
            )}

            {/* Order Details & Complete Price Breakdown */}
            <section className="rounded-3xl border border-rose-200/70 bg-white p-5 shadow-xs sm:p-6">
              <h2 className="mb-3 text-sm font-bold text-stone-900">รายละเอียดคำสั่งซื้อ</h2>

              <div className="space-y-1.5 rounded-2xl bg-stone-50 p-3.5 text-xs text-stone-700 sm:text-sm">
                <p className="flex items-center gap-2">
                  <UserIcon className="h-4 w-4 shrink-0 text-brand-red" />
                  <span className="font-semibold text-stone-900">{order.customerName}</span>
                </p>
                <p className="flex items-center gap-2">
                  <PhoneIcon className="h-4 w-4 shrink-0 text-brand-red" />
                  <span className="tabular-nums">{order.customerPhone}</span>
                </p>
                <p className="flex items-start gap-2">
                  <MapPinIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-red" />
                  <span>{order.deliveryAddress}</span>
                </p>
                {order.customerNote && (
                  <p className="pt-1 text-xs text-stone-600">
                    หมายเหตุ: {order.customerNote}
                  </p>
                )}
              </div>

              <div className="mt-3 divide-y divide-stone-100">
                {order.items.map((item, idx) => (
                  <div key={`${item.menuItemId}-${idx}`} className="py-2.5 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-stone-900">
                        {item.itemNameSnapshot}{" "}
                        <span className="tabular-nums text-brand-red">x{item.quantity}</span>
                      </p>
                      <p className="shrink-0 font-bold tabular-nums text-stone-900">
                        {item.lineTotal}.-
                      </p>
                    </div>

                    {item.addonsSnapshot && item.addonsSnapshot.length > 0 && (
                      <p className="mt-0.5 text-xs text-stone-600">
                        {formatSelectedOptionsSummary(item.addonsSnapshot)}
                      </p>
                    )}

                    {item.itemNote && (
                      <p className="mt-0.5 text-xs font-medium text-brand-red">
                        หมายเหตุ: {item.itemNote}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              <div className="mt-2 space-y-1.5 border-t border-stone-200 pt-3 text-sm">
                <div className="flex justify-between text-xs text-stone-600">
                  <span>ค่าอาหาร</span>
                  <span className="font-semibold tabular-nums text-stone-800">
                    {order.subtotalAmount}.-
                  </span>
                </div>
                {order.deliveryFee > 0 && (
                  <div className="flex justify-between text-xs text-stone-600">
                    <span>ค่าจัดส่ง</span>
                    <span className="font-semibold tabular-nums text-stone-800">
                      {order.deliveryFee}.-
                    </span>
                  </div>
                )}
                <div className="flex items-baseline justify-between pt-1">
                  <span className="text-sm font-bold text-stone-900">ยอดโอนรวมทั้งหมด</span>
                  <span className="text-xl font-bold tabular-nums text-brand-red">
                    {order.totalAmount}.-
                  </span>
                </div>
              </div>
            </section>

            {/* Slip preview */}
            {order.slipImageUrl && (
              <section className="rounded-3xl border border-rose-200/70 bg-white p-5 shadow-xs sm:p-6">
                <h2 className="mb-3 text-sm font-bold text-stone-900">สลิปโอนเงินที่แนบ</h2>
                <img
                  src={order.slipImageUrl}
                  alt="สลิปโอนเงินของออเดอร์"
                  className="mx-auto max-h-72 rounded-2xl border border-stone-200 object-contain"
                />
              </section>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
