"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle as AlertCircleIcon,
  Check as CheckIcon,
  Copy as CopyIcon,
  CreditCard as CreditCardIcon,
  Home as HomeIcon,
  ImagePlus as ImageUploadIcon,
  MessageCircle as MessageCircleIcon,
  Phone as PhoneIcon,
  ShieldCheck as ShieldCheckIcon,
  Trash2 as TrashIcon,
  User as UserIcon,
  X as CloseIcon,
} from "lucide-react";
import { getSavedCustomerProfile, isValidThaiPhone } from "@/services/orderService";
import {
  calculateDeliveryFee,
  DELIVERY_ZONES,
  formatSelectedOptionsSummary,
} from "@/services/shopService";

export default function CheckoutModal({
  shop,
  deliveryZones = DELIVERY_ZONES,
  items,
  summary,
  activeQueueCount,
  onClose,
  onSubmitOrder,
}) {
  const zones =
    Array.isArray(deliveryZones) && deliveryZones.length > 0
      ? deliveryZones
      : DELIVERY_ZONES;

  // Read saved profile lazily ONCE on mount (never on every keystroke)
  const [customerName, setCustomerName] = useState(
    () => getSavedCustomerProfile().customerName || ""
  );
  const [customerPhone, setCustomerPhone] = useState(
    () => getSavedCustomerProfile().customerPhone || ""
  );
  const [deliveryAddress, setDeliveryAddress] = useState(
    () => getSavedCustomerProfile().deliveryAddress || ""
  );
  const [customerNote, setCustomerNote] = useState("");
  const [deliveryZoneId, setDeliveryZoneId] = useState(zones[0].id);
  const [slipPreviewUrl, setSlipPreviewUrl] = useState("");
  const [slipFileName, setSlipFileName] = useState("");
  const [copyStatus, setCopyStatus] = useState("idle"); // idle | copied | failed
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const copyTimerRef = useRef(null);
  const errorRef = useRef(null);

  const deliveryFee = calculateDeliveryFee(deliveryZoneId, zones);
  const payableTotalAmount = (summary.subtotal ?? 0) + deliveryFee;

  const hasSlipOrNote = Boolean(slipPreviewUrl || customerNote.trim());

  const handleSafeClose = () => {
    if (isSubmitting) return;
    if (hasSlipOrNote) {
      const confirmed = window.confirm(
        "คุณแนบสลิปหรือกรอกข้อมูลไว้แล้ว ต้องการปิดหน้าชำระเงินใช่ไหม? (รายการในตะกร้าจะยังคงอยู่)"
      );
      if (!confirmed) return;
    }
    onClose();
  };

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        handleSafeClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  });

  const handleCopyAccount = async () => {
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    try {
      await navigator.clipboard.writeText(shop.bankAccountNumber.replaceAll("-", ""));
      setCopyStatus("copied");
    } catch {
      setCopyStatus("failed");
    }
    copyTimerRef.current = window.setTimeout(() => setCopyStatus("idle"), 2500);
  };

  const handleSlipChange = (event) => {
    setErrorMessage("");
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setErrorMessage("กรุณาอัปโหลดไฟล์รูปภาพสลิปเท่านั้น (JPG, PNG, WEBP)");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage("ขนาดไฟล์สลิปต้องไม่เกิน 5 MB");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setSlipPreviewUrl(typeof reader.result === "string" ? reader.result : "");
      setSlipFileName(file.name);
    };
    reader.onerror = () => {
      setErrorMessage("ไม่สามารถอ่านไฟล์รูปสลิปได้ กรุณาลองเลือกรูปใหม่อีกครั้ง");
      event.target.value = "";
    };
    reader.readAsDataURL(file);
  };

  const showError = (msg) => {
    setErrorMessage(msg);
    requestAnimationFrame(() => {
      errorRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage("");

    if (!customerName.trim() || !customerPhone.trim() || !deliveryAddress.trim()) {
      showError("กรุณากรอกชื่อเล่น เบอร์โทร และที่อยู่จัดส่งให้ครบถ้วน");
      return;
    }

    if (!isValidThaiPhone(customerPhone)) {
      showError("กรุณากรอกเบอร์โทรศัพท์ที่ถูกต้อง (9–10 หลัก ขึ้นต้นด้วย 0 เช่น 089-123-4567)");
      return;
    }

    if (!slipPreviewUrl) {
      showError("กรุณาโอนเงินและแนบสลิปโอนเงินก่อนกดยืนยันการสั่งซื้อ");
      return;
    }

    try {
      setIsSubmitting(true);
      await onSubmitOrder({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        deliveryAddress: deliveryAddress.trim(),
        deliveryZone: deliveryZoneId,
        customerNote: customerNote.trim(),
        slipImageUrl: slipPreviewUrl,
      });
    } catch (err) {
      showError(err?.message || "ไม่สามารถส่งออเดอร์ได้ กรุณาลองใหม่อีกครั้ง");
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/60 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={() => {
        // Prevent accidental backdrop taps from wiping an uploaded slip
        if (!hasSlipOrNote && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-modal-title"
        className="flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl md:max-w-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <CreditCardIcon className="h-5 w-5 text-brand-red" />
            <div>
              <h2 id="checkout-modal-title" className="text-lg font-bold text-stone-900">
                ชำระเงินและที่อยู่จัดส่ง
              </h2>
              <p className="text-sm text-stone-600">
                ส่งออเดอร์พร้อมสลิปแล้วเข้าคิวทันที (คิวก่อนหน้า{" "}
                <span className="font-bold tabular-nums text-brand-red">
                  {activeQueueCount}
                </span>{" "}
                คิว)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSafeClose}
            aria-label="ปิดหน้าชำระเงิน"
            className="flex h-10 w-10 items-center justify-center rounded-full text-stone-600 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-brand-red"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* Left Column: Bank Transfer + Slip Upload */}
            <div className="space-y-4">
              <div className="space-y-3">
                <p className="text-base font-bold text-stone-900">
                  1. เลือกโซนจัดส่งและโอนเงินตามยอดสุทธิ
                </p>

                {/* Delivery Zone Selector — updates delivery fee & payable total immediately */}
                <div
                  role="radiogroup"
                  aria-label="เลือกโซนจัดส่ง"
                  className="grid grid-cols-1 gap-2 sm:grid-cols-2"
                >
                  {zones.map((zone) => {
                    const isSelected = deliveryZoneId === zone.id;
                    return (
                      <button
                        key={zone.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => setDeliveryZoneId(zone.id)}
                        className={`flex items-start justify-between gap-2 rounded-xl border px-3.5 py-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-red ${
                          isSelected
                            ? "border-brand-red bg-brand-cream ring-1 ring-brand-red"
                            : "border-stone-200 bg-white hover:border-stone-300"
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <span
                            aria-hidden="true"
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                              isSelected
                                ? "border-brand-red bg-brand-red"
                                : "border-stone-300 bg-white"
                            }`}
                          >
                            {isSelected && (
                              <span className="h-1.5 w-1.5 rounded-full bg-white" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-bold leading-snug text-stone-900">
                              {zone.label}
                            </p>
                            <p className="mt-0.5 text-xs text-stone-500">
                              {zone.description}
                            </p>
                          </div>
                        </div>

                        <span
                          className={`shrink-0 text-xs font-bold tabular-nums ${
                            zone.fee === 0 ? "text-line-green" : "text-brand-red"
                          }`}
                        >
                          {zone.fee === 0 ? "ส่งฟรี" : `+${zone.fee}.-`}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#4E2A84] text-sm font-bold text-white shadow-xs">
                      {shop.bankShortCode}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1 text-sm leading-relaxed text-stone-700">
                      <p className="text-base font-bold text-stone-900">{shop.bankName}</p>
                      <p className="select-all text-base font-bold tabular-nums text-stone-900">
                        {shop.bankAccountNumber}
                      </p>
                      <p>ชื่อบัญชี : {shop.bankAccountName}</p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyAccount}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-sm font-bold text-brand-red ring-1 ring-rose-300 transition hover:bg-brand-blush"
                    >
                      {copyStatus === "copied" ? (
                        <>
                          <CheckIcon className="h-4 w-4 text-emerald-700" />
                          คัดลอกเลขบัญชีแล้ว
                        </>
                      ) : (
                        <>
                          <CopyIcon className="h-4 w-4" />
                          คัดลอกเลขบัญชี
                        </>
                      )}
                    </button>

                    {copyStatus === "failed" && (
                      <span role="status" className="text-sm font-medium text-amber-800">
                        กรุณาแตะค้างที่เลขบัญชีเพื่อคัดลอก
                      </span>
                    )}
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-stone-600">
                    {shop.transferNote}
                  </p>

                  {/* Order summary merged cleanly into the same bank card */}
                  <div className="mt-3.5 border-t border-stone-200 pt-3.5 text-sm text-stone-700">
                    <p className="font-bold text-stone-900">
                      สรุปรายการก่อนโอน ({summary.totalQuantity} รายการ)
                    </p>
                    <ul className="mt-2 space-y-2">
                      {items.map((it) => (
                        <li key={it.cartKey} className="flex justify-between gap-2">
                          <span className="min-w-0">
                            <span className="font-semibold text-stone-900">
                              {it.name} x{it.quantity}
                            </span>
                            {it.selectedOptions.length > 0 && (
                              <span className="block text-xs text-stone-600">
                                {formatSelectedOptionsSummary(it.selectedOptions)}
                              </span>
                            )}
                            {it.itemNote && (
                              <span className="block text-xs text-brand-red">
                                หมายเหตุ: {it.itemNote}
                              </span>
                            )}
                          </span>
                          <span className="shrink-0 font-bold tabular-nums text-stone-900">
                            {it.unitTotalPrice * it.quantity}.-
                          </span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-2.5 space-y-1 border-t border-stone-200 pt-2.5">
                      <div className="flex justify-between text-xs text-stone-600">
                        <span>ค่าจัดส่ง</span>
                        <span
                          className={`font-semibold tabular-nums ${
                            deliveryFee === 0 ? "text-line-green" : "text-stone-900"
                          }`}
                        >
                          {deliveryFee === 0 ? "ส่งฟรี" : `+${deliveryFee}.-`}
                        </span>
                      </div>
                      <div className="flex justify-between text-base font-bold text-brand-red">
                        <span>ยอดโอนสุทธิ</span>
                        <span className="tabular-nums">{payableTotalAmount}.-</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Slip Upload Dropzone — sr-only input for full keyboard accessibility */}
              <div>
                <p className="mb-1.5 text-base font-bold text-stone-900">
                  2. แนบสลิปการโอนเงิน <span className="text-brand-red">*</span>
                </p>

                {!slipPreviewUrl ? (
                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-stone-300 bg-stone-50 px-4 py-7 text-center transition hover:border-brand-red hover:bg-brand-blush/40 focus-within:border-brand-red focus-within:ring-2 focus-within:ring-brand-red">
                    <ImageUploadIcon className="h-8 w-8 text-stone-500" />
                    <span className="mt-2 text-base font-semibold text-stone-800">
                      กดเลือกไฟล์รูปภาพ หรือถ่ายรูปสลิป
                    </span>
                    <span className="mt-1 text-sm text-stone-600">
                      รองรับ JPG, PNG, WEBP (ไม่เกิน 5 MB)
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleSlipChange}
                      className="sr-only"
                    />
                  </label>
                ) : (
                  <div className="overflow-hidden rounded-2xl border border-emerald-300 bg-emerald-50/50 p-3">
                    <div className="flex items-center justify-between gap-2 pb-2">
                      <span className="flex items-center gap-1.5 truncate text-sm font-bold text-emerald-800">
                        <ShieldCheckIcon className="h-4 w-4 shrink-0" />
                        {slipFileName || "แนบสลิปเรียบร้อย"}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSlipPreviewUrl("");
                          setSlipFileName("");
                        }}
                        className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 text-sm font-bold text-brand-red hover:bg-brand-blush"
                      >
                        <TrashIcon className="h-4 w-4" />
                        เปลี่ยนรูป
                      </button>
                    </div>
                    <img
                      src={slipPreviewUrl}
                      alt="ตัวอย่างสลิปโอนเงิน"
                      className="mx-auto max-h-52 rounded-xl object-contain"
                    />
                  </div>
                )}
              </div>

              {/* Discreet LINE help right at payment moment */}
              <div className="flex items-center justify-between gap-2 rounded-xl bg-stone-50 px-3.5 py-3 text-sm text-stone-700">
                <span>ติดปัญหาโอนเงินหรือสอบถามเพิ่มเติม?</span>
                <a
                  href={shop.lineOaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 font-bold text-line-green hover:underline"
                >
                  <MessageCircleIcon className="h-4 w-4" />
                  ทักไลน์ร้าน
                </a>
              </div>
            </div>

            {/* Right Column: Customer Delivery Details + Submit */}
            <div className="flex flex-col justify-between space-y-4">
              <div className="space-y-3.5">
                <p className="text-base font-bold text-stone-900">
                  3. ข้อมูลผู้รับและที่อยู่จัดส่ง
                </p>

                <div>
                  <label
                    htmlFor="customer-name"
                    className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-stone-800"
                  >
                    <UserIcon className="h-4 w-4 text-stone-600" />
                    ชื่อเล่นลูกค้า <span className="text-brand-red">*</span>
                  </label>
                  <input
                    id="customer-name"
                    type="text"
                    autoComplete="name"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="เช่น น้องพลอย"
                    className="w-full rounded-xl border border-stone-300 bg-stone-50/60 px-4 py-3 text-base text-stone-900 placeholder:text-stone-500 focus:border-brand-red focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="customer-phone"
                    className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-stone-800"
                  >
                    <PhoneIcon className="h-4 w-4 text-stone-600" />
                    เบอร์โทรติดต่อ <span className="text-brand-red">*</span>
                  </label>
                  <input
                    id="customer-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="เช่น 089-123-4567"
                    className="w-full rounded-xl border border-stone-300 bg-stone-50/60 px-4 py-3 text-base tabular-nums text-stone-900 placeholder:text-stone-500 focus:border-brand-red focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="delivery-address"
                    className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-stone-800"
                  >
                    <HomeIcon className="h-4 w-4 text-stone-600" />
                    หอพัก / ที่อยู่จัดส่ง <span className="text-brand-red">*</span>
                  </label>
                  <textarea
                    id="delivery-address"
                    rows={2}
                    autoComplete="street-address"
                    required
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="ชื่อหอพัก / ตึก / ห้อง / บ้านเลขที่ และจุดสังเกต"
                    className="w-full rounded-xl border border-stone-300 bg-stone-50/60 px-4 py-3 text-base text-stone-900 placeholder:text-stone-500 focus:border-brand-red focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="customer-note"
                    className="mb-1.5 block text-sm font-semibold text-stone-700"
                  >
                    หมายเหตุถึงคนส่ง <span className="font-normal text-stone-500">(ไม่บังคับ)</span>
                  </label>
                  <input
                    id="customer-note"
                    type="text"
                    value={customerNote}
                    onChange={(e) => setCustomerNote(e.target.value)}
                    placeholder="เช่น ถึงแล้วโทรแจ้ง / วางไว้หน้าหอ"
                    className="w-full rounded-xl border border-stone-300 bg-stone-50/60 px-4 py-3 text-base text-stone-900 placeholder:text-stone-500 focus:border-brand-red focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-100"
                  />
                </div>
              </div>

              <div className="space-y-3 pt-1">
                {errorMessage && (
                  <div
                    ref={errorRef}
                    role="alert"
                    className="flex items-center gap-2 rounded-xl bg-brand-blush px-3.5 py-3 text-sm font-semibold text-brand-red"
                  >
                    <AlertCircleIcon className="h-4 w-4 shrink-0" />
                    {errorMessage}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full rounded-full bg-brand-red py-3.5 text-base font-bold tabular-nums text-white shadow-sm transition hover:bg-brand-red-dark disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmitting
                    ? "กำลังส่งออเดอร์..."
                    : `ยืนยันการสั่งซื้อ • ${payableTotalAmount}.-`}
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
