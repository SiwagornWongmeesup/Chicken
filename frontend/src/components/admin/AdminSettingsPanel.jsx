"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle as AlertCircleIcon,
  Bell as BellIcon,
  BellOff as BellOffIcon,
  Building2 as BankIcon,
  CheckCircle2 as CheckCircleIcon,
  ExternalLink as ExternalLinkIcon,
  Loader2 as LoadingSpinnerIcon,
  RotateCcw as ResetIcon,
  Save as SaveIcon,
  Send as TestPushIcon,
  Smartphone as SmartphoneIcon,
  Store as StoreIcon,
} from "lucide-react";
import {
  fetchAdminSettings,
  toggleAdminShopOpenStatus,
  updateAdminSettings,
} from "@/services/adminSettingsService";
import {
  disableDevicePushNotifications,
  enableDevicePushNotifications,
  getCurrentDevicePushState,
  sendTestPushNotification,
} from "@/services/adminPushService";

const THAI_BANK_PRESETS = [
  { shortCode: "SCB", name: "ธนาคารไทยพาณิชย์" },
  { shortCode: "KBANK", name: "ธนาคารกสิกรไทย" },
  { shortCode: "KTB", name: "ธนาคารกรุงไทย" },
  { shortCode: "BBL", name: "ธนาคารกรุงเทพ" },
  { shortCode: "BAY", name: "ธนาคารกรุงศรีอยุธยา" },
  { shortCode: "TTB", name: "ธนาคารทหารไทยธนชาต" },
  { shortCode: "GSB", name: "ธนาคารออมสิน" },
];

const EMPTY_FORM = {
  shopName: "",
  tagline: "",
  heroTitle: "",
  bankName: "",
  bankShortCode: "",
  bankAccountNumber: "",
  bankAccountName: "",
};

function toFormValues(shop) {
  if (!shop) return { ...EMPTY_FORM };
  return {
    shopName: shop.shopName || "",
    tagline: shop.tagline || "",
    heroTitle: shop.heroTitle || "",
    bankName: shop.bankName || "",
    bankShortCode: shop.bankShortCode || "",
    bankAccountNumber: shop.bankAccountNumber || "",
    bankAccountName: shop.bankAccountName || "",
  };
}

function formatUpdatedAtTH(isoString) {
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

export default function AdminSettingsPanel() {
  const [shop, setShop] = useState(null);
  const [activeQueueCount, setActiveQueueCount] = useState(0);
  const [form, setForm] = useState(EMPTY_FORM);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [togglingOpen, setTogglingOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [feedbackNotice, setFeedbackNotice] = useState("");

  const [pushState, setPushState] = useState({
    loading: true,
    supported: true,
    iosNeedsInstall: false,
    configured: false,
    publicKey: null,
    permission: "default",
    isSubscribed: false,
    deviceCount: 0,
  });
  const [pushBusy, setPushBusy] = useState(false);
  const [testingPush, setTestingPush] = useState(false);
  const [pushError, setPushError] = useState("");

  const loadPushState = useCallback(async () => {
    try {
      const state = await getCurrentDevicePushState();
      setPushState({ loading: false, ...state });
      setPushError("");
    } catch (err) {
      setPushState((prev) => ({ ...prev, loading: false }));
      setPushError(
        err?.message || "ไม่สามารถตรวจสอบสถานะการแจ้งเตือนบนอุปกรณ์นี้ได้"
      );
    }
  }, []);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setErrorMessage("");
    try {
      const data = await fetchAdminSettings();
      setShop(data.shop);
      setActiveQueueCount(data.activeQueueCount);
      setForm(toFormValues(data.shop));
    } catch (err) {
      setErrorMessage(
        err?.message || "ไม่สามารถโหลดข้อมูลการตั้งค่าร้านได้ กรุณาลองใหม่อีกครั้ง"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
    loadPushState();
  }, [loadSettings, loadPushState]);

  useEffect(() => {
    if (!feedbackNotice) return undefined;
    const timer = setTimeout(() => setFeedbackNotice(""), 4000);
    return () => clearTimeout(timer);
  }, [feedbackNotice]);

  const isDirty = useMemo(() => {
    if (!shop) return false;
    const saved = toFormValues(shop);
    return Object.keys(EMPTY_FORM).some((key) => form[key] !== saved[key]);
  }, [shop, form]);

  function handleFieldChange(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errorMessage) setErrorMessage("");
  }

  function handleSelectBankPreset(preset) {
    setForm((prev) => ({
      ...prev,
      bankName: preset.name,
      bankShortCode: preset.shortCode,
    }));
    if (errorMessage) setErrorMessage("");
  }

  function handleResetForm() {
    setForm(toFormValues(shop));
    setErrorMessage("");
  }

  async function handleToggleShopOpen() {
    if (!shop || togglingOpen) return;

    const nextIsOpen = !shop.isOpen;
    setTogglingOpen(true);
    setErrorMessage("");

    try {
      const updatedShop = await toggleAdminShopOpenStatus(nextIsOpen);
      setShop(updatedShop);
      setFeedbackNotice(
        updatedShop.isOpen
          ? "เปิดรับออเดอร์หน้าร้านเรียบร้อยแล้ว"
          : "ปิดรับออเดอร์หน้าร้านชั่วคราวเรียบร้อยแล้ว"
      );
    } catch (err) {
      setErrorMessage(
        err?.message || "ไม่สามารถเปลี่ยนสถานะเปิด–ปิดร้านได้ กรุณาลองใหม่"
      );
    } finally {
      setTogglingOpen(false);
    }
  }

  async function handleSaveSettings(event) {
    event.preventDefault();
    if (!isDirty || saving) return;

    const trimmedShopName = form.shopName.trim();
    const trimmedBankName = form.bankName.trim();
    const trimmedBankShortCode = form.bankShortCode.trim().toUpperCase();
    const trimmedBankAccountNumber = form.bankAccountNumber.trim();
    const trimmedBankAccountName = form.bankAccountName.trim();

    if (!trimmedShopName) {
      setErrorMessage("กรุณากรอกชื่อร้านค้า");
      return;
    }

    if (
      !trimmedBankName ||
      !trimmedBankShortCode ||
      !trimmedBankAccountNumber ||
      !trimmedBankAccountName
    ) {
      setErrorMessage("กรุณากรอกข้อมูลบัญชีธนาคารรับโอนให้ครบทุกช่อง");
      return;
    }

    const digitsOnly = trimmedBankAccountNumber.replace(/[\s-]/g, "");
    if (!/^\d{9,15}$/.test(digitsOnly)) {
      setErrorMessage("กรุณากรอกเลขที่บัญชีธนาคารให้ถูกต้อง (ตัวเลข 9–15 หลัก)");
      return;
    }

    setSaving(true);
    setErrorMessage("");

    try {
      const updatedShop = await updateAdminSettings({
        shopName: trimmedShopName,
        tagline: form.tagline.trim(),
        heroTitle: form.heroTitle.trim(),
        bankName: trimmedBankName,
        bankShortCode: trimmedBankShortCode,
        bankAccountNumber: trimmedBankAccountNumber,
        bankAccountName: trimmedBankAccountName,
      });

      setShop(updatedShop);
      setForm(toFormValues(updatedShop));
      setFeedbackNotice("บันทึกการตั้งค่าร้านค้าเรียบร้อยแล้ว");
    } catch (err) {
      setErrorMessage(
        err?.message || "ไม่สามารถบันทึกการตั้งค่าร้านค้าได้ กรุณาลองใหม่อีกครั้ง"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleDevicePush() {
    if (pushBusy || pushState.loading) return;
    setPushBusy(true);
    setPushError("");

    try {
      if (pushState.isSubscribed) {
        const res = await disableDevicePushNotifications();
        setPushState((prev) => ({
          ...prev,
          isSubscribed: false,
          deviceCount: res.deviceCount,
        }));
        setFeedbackNotice("ปิดรับแจ้งเตือนบนอุปกรณ์นี้เรียบร้อยแล้ว");
      } else {
        const res = await enableDevicePushNotifications(pushState.publicKey);
        setPushState((prev) => ({
          ...prev,
          isSubscribed: true,
          permission: "granted",
          deviceCount: res.deviceCount,
        }));
        setFeedbackNotice(
          "เปิดรับแจ้งเตือนออเดอร์บนอุปกรณ์นี้เรียบร้อยแล้ว!"
        );
      }
    } catch (err) {
      setPushError(
        err?.message || "ไม่สามารถเปลี่ยนสถานะแจ้งเตือนบนอุปกรณ์นี้ได้"
      );
      loadPushState();
    } finally {
      setPushBusy(false);
    }
  }

  async function handleSendTestPush() {
    if (testingPush || pushBusy) return;
    setTestingPush(true);
    setPushError("");

    try {
      const result = await sendTestPushNotification();
      if (result.sent > 0) {
        setFeedbackNotice(
          `ส่งข้อความทดสอบไปยังอุปกรณ์ที่เปิดรับไว้แล้ว (${result.sent} เครื่อง)`
        );
      } else {
        setPushError(
          "ไม่สามารถส่งแจ้งเตือนได้ กรุณาลองปิดแล้วเปิดรับแจ้งเตือนใหม่อีกครั้ง"
        );
        loadPushState();
      }
    } catch (err) {
      setPushError(err?.message || "ส่งแจ้งเตือนทดสอบไม่สำเร็จ");
    } finally {
      setTestingPush(false);
    }
  }

  if (loading) {
    return (
      <section className="space-y-6" aria-busy="true" aria-label="กำลังโหลดการตั้งค่าร้านค้า">
        <div className="space-y-2">
          <div className="h-9 w-52 animate-pulse rounded-xl bg-stone-200" />
          <div className="h-5 w-80 animate-pulse rounded-lg bg-stone-100" />
        </div>
        <div className="h-32 animate-pulse rounded-2xl border border-brand-sand bg-white" />
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="h-96 animate-pulse rounded-2xl border border-brand-sand bg-white lg:col-span-2" />
          <div className="h-72 animate-pulse rounded-2xl border border-brand-sand bg-white" />
        </div>
      </section>
    );
  }

  if (!shop) {
    return (
      <section className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight text-stone-900">
          ตั้งค่าร้านค้า
        </h1>
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-brand-blush px-4 py-3.5 text-sm font-medium text-brand-red"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircleIcon className="h-5 w-5 shrink-0" />
            <span>{errorMessage || "ไม่พบข้อมูลการตั้งค่าร้านค้า"}</span>
          </div>
          <button
            type="button"
            onClick={loadSettings}
            className="cursor-pointer rounded-xl bg-white px-3.5 py-1.5 text-xs font-semibold text-brand-red shadow-xs hover:bg-rose-50"
          >
            ลองโหลดใหม่
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl">
            ตั้งค่าร้านค้า
          </h1>
          <p className="mt-1.5 text-base text-stone-600">
            ควบคุมการเปิด–ปิดรับออเดอร์ ข้อมูลหน้าร้าน และบัญชีธนาคารรับโอนเงิน
          </p>
        </div>

        <Link
          href="/"
          target="_blank"
          className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-brand-sand bg-white px-3.5 py-2 text-sm font-medium text-stone-700 shadow-xs transition hover:border-stone-300 hover:bg-brand-cream hover:text-stone-900"
        >
          <span>ดูหน้าร้านจริง</span>
          <ExternalLinkIcon className="h-4 w-4 text-stone-400" />
        </Link>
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
          className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-brand-blush px-4 py-3 text-sm font-medium text-brand-red"
        >
          <AlertCircleIcon className="h-5 w-5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* 1-Click Open / Close Store Card */}
      <div className="rounded-2xl border border-brand-sand bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 rounded-full bg-stone-100 px-3 py-1 text-xs font-semibold text-stone-800">
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${
                    shop.isOpen ? "bg-emerald-600" : "bg-brand-red"
                  }`}
                />
                {shop.isOpen ? "กำลังเปิดรับออเดอร์" : "ปิดรับออเดอร์ชั่วคราว"}
              </span>

              <span className="text-xs font-medium text-stone-500 tabular-nums">
                คิวรอทำวันนี้ {activeQueueCount} คิว
              </span>
            </div>

            <h2 className="text-lg font-semibold text-stone-900">
              สถานะการเปิด–ปิดหน้าร้าน
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-stone-600">
              {shop.isOpen
                ? "ลูกค้าสามารถเลือกเมนูและส่งออเดอร์ได้ตามปกติ หากวัตถุดิบหมดหรือพักเตา สามารถกดปิดรับออเดอร์ชั่วคราวได้ทันที"
                : "หน้าร้านกำลังแสดงป้ายปิดรับออเดอร์ชั่วคราว ลูกค้าจะไม่สามารถส่งออเดอร์ใหม่ได้ แต่ออเดอร์เดิมที่ค้างอยู่ยังจัดการต่อได้ตามปกติ"}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-3 self-start sm:self-center">
            <button
              type="button"
              role="switch"
              aria-checked={shop.isOpen}
              aria-label="สลับสถานะเปิด–ปิดร้าน"
              disabled={togglingOpen}
              onClick={handleToggleShopOpen}
              className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full p-1 transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
                shop.isOpen ? "bg-emerald-600" : "bg-stone-300"
              }`}
            >
              <span
                className={`inline-block h-6 w-6 rounded-full bg-white shadow-xs transition-transform duration-200 ${
                  shop.isOpen ? "translate-x-6" : "translate-x-0"
                }`}
              />
            </button>

            <button
              type="button"
              disabled={togglingOpen}
              onClick={handleToggleShopOpen}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                shop.isOpen
                  ? "border border-stone-200 bg-white text-stone-700 hover:border-rose-200 hover:bg-brand-blush/60 hover:text-brand-red"
                  : "bg-brand-red text-white hover:bg-brand-red-dark"
              }`}
            >
              {togglingOpen && (
                <LoadingSpinnerIcon className="h-4 w-4 animate-spin" />
              )}
              <span>{shop.isOpen ? "ปิดร้านชั่วคราว" : "เปิดรับออเดอร์"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Settings Form + Live Customer Preview */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleSaveSettings}
          className="divide-y divide-brand-sand rounded-2xl border border-brand-sand bg-white shadow-xs lg:col-span-2"
        >
          {/* Storefront details */}
          <div className="space-y-4 p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-cream text-brand-red">
                <StoreIcon className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-stone-900">
                  ข้อมูลหน้าร้าน
                </h2>
                <p className="text-xs text-stone-500">
                  แสดงที่แถบหัวเว็บและหน้าสั่งอาหารของลูกค้า
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="shop-name"
                  className="mb-1.5 block text-sm font-medium text-stone-800"
                >
                  ชื่อร้านค้า <span className="text-brand-red">*</span>
                </label>
                <input
                  id="shop-name"
                  type="text"
                  maxLength={120}
                  required
                  value={form.shopName}
                  onChange={(e) => handleFieldChange("shopName", e.target.value)}
                  placeholder="เช่น Luckyahome"
                  className="w-full rounded-xl border border-stone-200 bg-brand-cream/40 px-3.5 py-2.5 text-sm text-stone-900 outline-none transition focus:border-brand-red focus:bg-white"
                />
              </div>

              <div>
                <label
                  htmlFor="shop-tagline"
                  className="mb-1.5 block text-sm font-medium text-stone-800"
                >
                  คำโปรยใต้ชื่อร้าน
                </label>
                <input
                  id="shop-tagline"
                  type="text"
                  maxLength={200}
                  value={form.tagline}
                  onChange={(e) => handleFieldChange("tagline", e.target.value)}
                  placeholder="เช่น ข้าวไก่กรอบ & ของทอดทำสดใหม่"
                  className="w-full rounded-xl border border-stone-200 bg-brand-cream/40 px-3.5 py-2.5 text-sm text-stone-900 outline-none transition focus:border-brand-red focus:bg-white"
                />
              </div>

              <div>
                <label
                  htmlFor="shop-hero-title"
                  className="mb-1.5 block text-sm font-medium text-stone-800"
                >
                  ข้อความหัวหน้าแรก
                </label>
                <input
                  id="shop-hero-title"
                  type="text"
                  maxLength={200}
                  value={form.heroTitle}
                  onChange={(e) => handleFieldChange("heroTitle", e.target.value)}
                  placeholder="เช่น ของอร่อยพร้อมเสิร์ฟ ทอดสดใหม่ตามคิว"
                  className="w-full rounded-xl border border-stone-200 bg-brand-cream/40 px-3.5 py-2.5 text-sm text-stone-900 outline-none transition focus:border-brand-red focus:bg-white"
                />
              </div>
            </div>
          </div>

          {/* Bank account details */}
          <div className="space-y-4 p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-cream text-brand-red">
                <BankIcon className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-stone-900">
                  บัญชีธนาคารสำหรับรับโอนเงิน
                </h2>
                <p className="text-xs text-stone-500">
                  ลูกค้าจะเห็นข้อมูลนี้ในหน้าชำระเงินก่อนแนบสลิป
                </p>
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-stone-500">
                เลือกธนาคารด่วน
              </p>
              <div className="flex flex-wrap gap-1.5">
                {THAI_BANK_PRESETS.map((preset) => {
                  const isActivePreset =
                    form.bankShortCode.trim().toUpperCase() === preset.shortCode;
                  return (
                    <button
                      key={preset.shortCode}
                      type="button"
                      onClick={() => handleSelectBankPreset(preset)}
                      className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                        isActivePreset
                          ? "border-brand-red bg-brand-red text-white"
                          : "border-stone-200 bg-brand-cream/50 text-stone-700 hover:border-stone-300 hover:bg-brand-cream"
                      }`}
                    >
                      {preset.shortCode}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="bank-name"
                  className="mb-1.5 block text-sm font-medium text-stone-800"
                >
                  ชื่อธนาคาร <span className="text-brand-red">*</span>
                </label>
                <input
                  id="bank-name"
                  type="text"
                  maxLength={120}
                  required
                  value={form.bankName}
                  onChange={(e) => handleFieldChange("bankName", e.target.value)}
                  placeholder="เช่น ธนาคารไทยพาณิชย์"
                  className="w-full rounded-xl border border-stone-200 bg-brand-cream/40 px-3.5 py-2.5 text-sm text-stone-900 outline-none transition focus:border-brand-red focus:bg-white"
                />
              </div>

              <div>
                <label
                  htmlFor="bank-short-code"
                  className="mb-1.5 block text-sm font-medium text-stone-800"
                >
                  รหัสย่อ <span className="text-brand-red">*</span>
                </label>
                <input
                  id="bank-short-code"
                  type="text"
                  maxLength={20}
                  required
                  value={form.bankShortCode}
                  onChange={(e) =>
                    handleFieldChange("bankShortCode", e.target.value.toUpperCase())
                  }
                  placeholder="เช่น SCB"
                  className="w-full rounded-xl border border-stone-200 bg-brand-cream/40 px-3.5 py-2.5 text-sm font-semibold uppercase text-stone-900 outline-none transition focus:border-brand-red focus:bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="bank-account-number"
                  className="mb-1.5 block text-sm font-medium text-stone-800"
                >
                  เลขที่บัญชี <span className="text-brand-red">*</span>
                </label>
                <input
                  id="bank-account-number"
                  type="text"
                  inputMode="numeric"
                  maxLength={50}
                  required
                  value={form.bankAccountNumber}
                  onChange={(e) =>
                    handleFieldChange("bankAccountNumber", e.target.value)
                  }
                  placeholder="เช่น 4240714968"
                  className="w-full rounded-xl border border-stone-200 bg-brand-cream/40 px-3.5 py-2.5 text-sm font-medium tabular-nums text-stone-900 outline-none transition focus:border-brand-red focus:bg-white"
                />
                <p className="mt-1 text-xs text-stone-500">
                  ใส่ตัวเลข 9–15 หลัก (มีขีดคั่นได้)
                </p>
              </div>

              <div>
                <label
                  htmlFor="bank-account-name"
                  className="mb-1.5 block text-sm font-medium text-stone-800"
                >
                  ชื่อบัญชี <span className="text-brand-red">*</span>
                </label>
                <input
                  id="bank-account-name"
                  type="text"
                  maxLength={120}
                  required
                  value={form.bankAccountName}
                  onChange={(e) =>
                    handleFieldChange("bankAccountName", e.target.value)
                  }
                  placeholder="เช่น นาย/นางสาว ..."
                  className="w-full rounded-xl border border-stone-200 bg-brand-cream/40 px-3.5 py-2.5 text-sm text-stone-900 outline-none transition focus:border-brand-red focus:bg-white"
                />
              </div>
            </div>
          </div>

          {/* Form footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
            <p className="text-xs text-stone-500 tabular-nums">
              {isDirty
                ? "มีการแก้ไขที่ยังไม่บันทึก"
                : `อัปเดตล่าสุด ${formatUpdatedAtTH(shop.updatedAt)}`}
            </p>

            <div className="flex items-center gap-2">
              {isDirty && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleResetForm}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm font-medium text-stone-700 transition hover:bg-brand-cream disabled:opacity-60"
                >
                  <ResetIcon className="h-4 w-4" />
                  <span>คืนค่าเดิม</span>
                </button>
              )}

              <button
                type="submit"
                disabled={!isDirty || saving}
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-brand-red px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-red-dark disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? (
                  <LoadingSpinnerIcon className="h-4 w-4 animate-spin" />
                ) : (
                  <SaveIcon className="h-4 w-4" />
                )}
                <span>บันทึกการเปลี่ยนแปลง</span>
              </button>
            </div>
          </div>
        </form>

        {/* Live customer preview */}
        <aside className="rounded-2xl border border-brand-sand bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold text-stone-500">
            ตัวอย่างที่ลูกค้าจะเห็นจริง
          </p>

          <div className="mt-3 space-y-4">
            <div className="rounded-xl bg-brand-red p-4 text-white">
              <div className="flex items-center justify-between gap-2">
                <p className="text-base font-bold">
                  {form.shopName.trim() || "ชื่อร้านค้า"}
                </p>
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold">
                  {shop.isOpen ? "เปิดร้าน" : "ปิดร้าน"}
                </span>
              </div>
              {form.tagline.trim() && (
                <p className="mt-0.5 text-xs text-rose-100">
                  {form.tagline.trim()}
                </p>
              )}
              {form.heroTitle.trim() && (
                <p className="mt-2.5 border-t border-white/15 pt-2.5 text-sm font-semibold leading-snug">
                  {form.heroTitle.trim()}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-brand-sand bg-brand-cream/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-stone-600">
                  {form.bankName.trim() || "ชื่อธนาคาร"}
                </span>
                {form.bankShortCode.trim() && (
                  <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-brand-red ring-1 ring-brand-sand">
                    {form.bankShortCode.trim().toUpperCase()}
                  </span>
                )}
              </div>

              <p className="mt-2 text-lg font-bold tracking-wide tabular-nums text-stone-900">
                {form.bankAccountNumber.trim() || "เลขที่บัญชี"}
              </p>
              <p className="mt-0.5 text-xs text-stone-600">
                ชื่อบัญชี: {form.bankAccountName.trim() || "-"}
              </p>
            </div>
          </div>
        </aside>
      </div>

      {/* PWA Web Push Notification Card */}
      <div className="rounded-2xl border border-brand-sand bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                pushState.isSubscribed
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-brand-blush text-brand-red"
              }`}
            >
              {pushState.isSubscribed ? (
                <BellIcon className="h-5 w-5" />
              ) : (
                <BellOffIcon className="h-5 w-5" />
              )}
            </div>

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-stone-900 sm:text-lg">
                  แจ้งเตือนออเดอร์และรีวิวบนอุปกรณ์นี้ (PWA Push)
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    pushState.isSubscribed
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-stone-100 text-stone-600"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-full ${
                      pushState.isSubscribed ? "bg-emerald-600" : "bg-stone-400"
                    }`}
                  />
                  {pushState.loading
                    ? "กำลังตรวจสอบ..."
                    : pushState.isSubscribed
                    ? "เปิดรับแจ้งเตือนบนเครื่องนี้แล้ว"
                    : "ยังไม่เปิดบนเครื่องนี้"}
                </span>
              </div>

              <p className="text-sm text-stone-600">
                เด้งแบนเนอร์แจ้งเตือนทันทีเมื่อมีออเดอร์ใหม่หรือรีวิวเข้า
                แตะที่แจ้งเตือนเพื่อเปิดหน้ารายการออเดอร์ได้ทันทีแม้ปิดแท็บไปแล้ว
              </p>

              {!pushState.loading && (
                <p className="text-xs text-stone-500 tabular-nums">
                  อุปกรณ์แอดมินที่เชื่อมต่ออยู่ในระบบทั้งหมด:{" "}
                  <strong className="text-stone-800">
                    {pushState.deviceCount} เครื่อง
                  </strong>
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
            {pushState.isSubscribed && (
              <button
                type="button"
                disabled={testingPush || pushBusy}
                onClick={handleSendTestPush}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-stone-700 transition hover:border-brand-red/40 hover:bg-brand-cream hover:text-brand-red disabled:cursor-not-allowed disabled:opacity-60"
              >
                {testingPush ? (
                  <LoadingSpinnerIcon className="h-4 w-4 animate-spin" />
                ) : (
                  <TestPushIcon className="h-4 w-4 text-brand-red" />
                )}
                <span>ทดสอบเด้งแจ้งเตือน</span>
              </button>
            )}

            <button
              type="button"
              disabled={
                pushState.loading ||
                pushBusy ||
                !pushState.supported ||
                !pushState.configured ||
                pushState.iosNeedsInstall
              }
              onClick={handleToggleDevicePush}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold shadow-xs transition disabled:cursor-not-allowed disabled:opacity-50 ${
                pushState.isSubscribed
                  ? "border border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                  : "bg-brand-red text-white hover:bg-brand-red-dark"
              }`}
            >
              {pushBusy ? (
                <LoadingSpinnerIcon className="h-4 w-4 animate-spin" />
              ) : pushState.isSubscribed ? (
                <BellOffIcon className="h-4 w-4" />
              ) : (
                <BellIcon className="h-4 w-4" />
              )}
              <span>
                {pushState.isSubscribed
                  ? "ปิดแจ้งเตือนเครื่องนี้"
                  : "เปิดรับแจ้งเตือนบนเครื่องนี้"}
              </span>
            </button>
          </div>
        </div>

        {/* Contextual guidance / error alerts */}
        {pushError && (
          <div
            role="alert"
            className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-brand-blush px-3.5 py-2.5 text-xs font-medium text-brand-red sm:text-sm"
          >
            <AlertCircleIcon className="h-4 w-4 shrink-0" />
            <span>{pushError}</span>
          </div>
        )}

        {!pushState.loading && !pushState.configured && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 sm:text-sm">
            เซิร์ฟเวอร์ยังไม่ได้ตั้งค่า <code className="font-mono font-semibold">VAPID_PUBLIC_KEY</code> และ{" "}
            <code className="font-mono font-semibold">VAPID_PRIVATE_KEY</code> ในไฟล์{" "}
            <code className="font-mono">backend/.env</code> (เพิ่มคีย์แล้วรีสตาร์ท Backend เพื่อเปิดใช้งาน)
          </div>
        )}

        {!pushState.loading && pushState.permission === "denied" && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-brand-blush/70 px-3.5 py-2.5 text-xs text-brand-red sm:text-sm">
            เบราว์เซอร์บล็อกการแจ้งเตือนของเว็บนี้อยู่ กรุณากดไอคอนรูปแม่กุญแจ/ตั้งค่าข้างช่อง URL แล้วเปลี่ยนสิทธิ์{" "}
            <strong>การแจ้งเตือน (Notifications)</strong> เป็น <strong>อนุญาต (Allow)</strong> จากนั้นรีเฟรชหน้านี้ครับ
          </div>
        )}

        {!pushState.loading && pushState.iosNeedsInstall && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-brand-sand bg-brand-cream/80 px-3.5 py-3 text-xs text-stone-700 sm:text-sm">
            <SmartphoneIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-red" />
            <div>
              <p className="font-semibold text-stone-900">
                สำหรับผู้ใช้งาน iPhone / iPad (iOS):
              </p>
              <p className="mt-0.5">
                แตะปุ่ม <strong>แชร์ (Share)</strong> ด้านล่าง Safari → เลือก{" "}
                <strong>&ldquo;เพิ่มไปยังหน้าจอโฮม&rdquo; (Add to Home Screen)</strong> →
                จากนั้นเปิดแอป Luckyahome จากหน้าจอโฮม แล้วกลับมากดปุ่มเปิดรับแจ้งเตือนครับ
              </p>
            </div>
          </div>
        )}

        {!pushState.loading && !pushState.supported && !pushState.iosNeedsInstall && (
          <div className="mt-4 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-xs text-stone-600 sm:text-sm">
            เบราว์เซอร์นี้ยังไม่รองรับ Web Push Notification (แนะนำใช้ Chrome, Edge หรือ Safari เวอร์ชันล่าสุด)
          </div>
        )}
      </div>
    </section>
  );
}
