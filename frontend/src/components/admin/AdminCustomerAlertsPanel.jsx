"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle as AlertCircleIcon,
  Bell as BellIcon,
  CheckCircle2 as CheckCircleIcon,
  ExternalLink as ExternalLinkIcon,
  Loader2 as LoadingSpinnerIcon,
  Megaphone as MegaphoneIcon,
  RotateCcw as ResetIcon,
  Save as SaveIcon,
  Send as ReshowIcon,
  X as CloseIcon,
} from "lucide-react";
import {
  fetchAdminAlertSettings,
  hasAnnouncementContent,
  sanitizeAnnouncementHtmlForRender,
  updateAdminAlertSettings,
} from "@/services/adminAlertService";
import AnnouncementRichEditor from "@/components/admin/AnnouncementRichEditor";

const QUICK_TEMPLATES = [
  {
    label: "โปรโมชันพิเศษ",
    title: "โปรโมชันพิเศษวันนี้!",
    message:
      '<h3 style="text-align: center"><span style="color: #c61b26">โปรโมชันพิเศษเฉพาะวันนี้!</span></h3><p>สั่งชุดกรอบคู่ใจวันนี้ <strong>ฟรีซอสจิ้มเพิ่ม 1 กระปุก</strong> หรือสั่งครบ <strong>200 บาท ส่งฟรีทุกโซน</strong> ครับ!</p>',
  },
  {
    label: "แจ้งวันหยุดร้าน",
    title: "แจ้งวันหยุดร้าน",
    message:
      "<p>ร้าน <strong>Luckyahome</strong> ขอหยุดให้บริการในวันพรุ่งนี้ 1 วัน และจะกลับมาเปิดรับออเดอร์ตามปกติในวันถัดไป</p><p>ขอบคุณลูกค้าทุกท่านที่อุดหนุนครับ</p>",
  },
  {
    label: "คิวเยอะ / รอเล็กน้อย",
    title: "แจ้งระยะเวลาจัดเตรียมออเดอร์",
    message:
      '<p>ขณะนี้มีออเดอร์เข้ามาจำนวนมาก อาจใช้เวลาทอดและจัดส่งนานกว่าปกติเล็กน้อยประมาณ <span style="color: #c61b26"><strong>15–20 นาที</strong></span></p><p>ขออภัยในความไม่สะดวกครับ</p>',
  },
];

function formatUpdatedAtTH(isoString) {
  if (!isoString) return "ยังไม่เคยบันทึก";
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

export default function AdminCustomerAlertsPanel() {
  const [saved, setSaved] = useState(null);
  const [enabled, setEnabled] = useState(false);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reshowing, setReshowing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [feedbackNotice, setFeedbackNotice] = useState("");

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    setErrorMessage("");
    try {
      const data = await fetchAdminAlertSettings();
      setSaved(data);
      setEnabled(Boolean(data.enabled));
      setTitle(data.title || "");
      setMessage(data.message || "");
    } catch (err) {
      setErrorMessage(
        err?.message || "ไม่สามารถโหลดข้อมูลประกาศหน้าร้านได้ กรุณาลองใหม่"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  useEffect(() => {
    if (!feedbackNotice) return undefined;
    const timer = setTimeout(() => setFeedbackNotice(""), 4000);
    return () => clearTimeout(timer);
  }, [feedbackNotice]);

  const isDirty = useMemo(() => {
    if (!saved) return false;
    return (
      enabled !== Boolean(saved.enabled) ||
      title !== (saved.title || "") ||
      message !== (saved.message || "")
    );
  }, [saved, enabled, title, message]);

  function handleApplyTemplate(template) {
    setTitle(template.title);
    setMessage(template.message);
    setEnabled(true);
    setErrorMessage("");
  }

  function handleReset() {
    if (!saved) return;
    setEnabled(Boolean(saved.enabled));
    setTitle(saved.title || "");
    setMessage(saved.message || "");
    setErrorMessage("");
  }

  async function handleSave(event) {
    event.preventDefault();
    if (saving || !isDirty) return;

    const trimmedTitle = title.trim();
    const trimmedMessage = message.trim();

    if (enabled && !hasAnnouncementContent(trimmedMessage)) {
      setErrorMessage("กรุณากรอกข้อความหรือแทรกรูปภาพประกาศก่อนเปิดใช้งานป๊อปอัป");
      return;
    }

    setSaving(true);
    setErrorMessage("");

    try {
      const updated = await updateAdminAlertSettings({
        enabled,
        title: trimmedTitle,
        message: trimmedMessage,
        forceReshow: false,
      });

      setSaved(updated);
      setEnabled(Boolean(updated.enabled));
      setTitle(updated.title || "");
      setMessage(updated.message || "");
      setFeedbackNotice(
        updated.enabled
          ? "เปิดใช้งานป๊อปอัปประกาศหน้าร้านเรียบร้อยแล้ว"
          : "ปิดการแสดงป๊อปอัปประกาศหน้าร้านเรียบร้อยแล้ว"
      );
    } catch (err) {
      setErrorMessage(
        err?.message || "ไม่สามารถบันทึกประกาศหน้าร้านได้ กรุณาลองใหม่"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleForceReshow() {
    if (!saved?.enabled || reshowing || saving) return;

    setReshowing(true);
    setErrorMessage("");

    try {
      const updated = await updateAdminAlertSettings({
        enabled: true,
        title: title.trim() || saved.title,
        message: hasAnnouncementContent(message) ? message.trim() : saved.message,
        forceReshow: true,
      });
      setSaved(updated);
      setEnabled(Boolean(updated.enabled));
      setTitle(updated.title || "");
      setMessage(updated.message || "");
      setFeedbackNotice(
        `อัปเดตรอบประกาศเป็นรอบที่ #${updated.version} แล้ว ลูกค้าทุกคนจะเห็นป๊อปอัปนี้เมื่อเปิดหน้าร้าน`
      );
    } catch (err) {
      setErrorMessage(err?.message || "ไม่สามารถสั่งแสดงประกาศซ้ำได้");
    } finally {
      setReshowing(false);
    }
  }

  if (loading) {
    return (
      <section className="space-y-6" aria-busy="true" aria-label="กำลังโหลดหน้าแจ้งเตือนลูกค้า">
        <div className="space-y-2">
          <div className="h-9 w-56 animate-pulse rounded-xl bg-stone-200" />
          <div className="h-5 w-80 animate-pulse rounded-lg bg-stone-100" />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          <div className="h-96 animate-pulse rounded-2xl border border-brand-sand bg-white lg:col-span-3" />
          <div className="h-80 animate-pulse rounded-2xl border border-brand-sand bg-white lg:col-span-2" />
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-4xl">
            แจ้งเตือนลูกค้า (ป๊อปอัปประชาสัมพันธ์)
          </h1>
          <p className="mt-1 text-sm text-stone-600 sm:text-base">
            ตั้งข้อความประกาศหรือโปรโมชันให้เด้งเป็นป๊อปอัปที่หน้าร้าน และให้ลูกค้ากดปิดได้เอง
          </p>
        </div>

        <Link
          href="/"
          target="_blank"
          className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-brand-sand bg-white px-3.5 py-2 text-sm font-medium text-stone-700 shadow-xs transition hover:border-stone-300 hover:bg-brand-cream hover:text-stone-900"
        >
          <span>ลองดูที่หน้าร้าน</span>
          <ExternalLinkIcon className="h-4 w-4 text-stone-400" />
        </Link>
      </div>

      {/* Alerts */}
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

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-5">
        {/* Form Card */}
        <form
          onSubmit={handleSave}
          className="divide-y divide-brand-sand rounded-2xl border border-brand-sand bg-white shadow-xs lg:col-span-3"
        >
          {/* Toggle switch row */}
          <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-800">
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 rounded-full ${
                      enabled ? "bg-emerald-600" : "bg-stone-400"
                    }`}
                  />
                  {enabled ? "เปิดแสดงป๊อปอัป" : "ปิดอยู่"}
                </span>
                {saved?.version && (
                  <span className="text-xs text-stone-400 tabular-nums">
                    รอบประกาศ #{saved.version}
                  </span>
                )}
              </div>
              <h2 className="text-base font-semibold text-stone-900">
                แสดงป๊อปอัปประกาศเมื่อลูกค้าเปิดหน้าร้าน
              </h2>
              <p className="text-xs text-stone-500">
                ลูกค้าที่กดปิดแล้วจะไม่เห็นซ้ำตอนรีเฟรช จนกว่าคุณจะแก้ไขข้อความใหม่
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={enabled}
              aria-label="เปิดหรือปิดป๊อปอัปประกาศหน้าร้าน"
              onClick={() => {
                setEnabled((prev) => !prev);
                setErrorMessage("");
              }}
              className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full p-1 transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/40 focus-visible:ring-offset-2 ${
                enabled ? "bg-emerald-600" : "bg-stone-300"
              }`}
            >
              <span
                className={`inline-block h-6 w-6 rounded-full bg-white shadow-xs transition-transform duration-200 ${
                  enabled ? "translate-x-6" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {/* Quick templates + inputs */}
          <div className="space-y-4 p-5 sm:p-6">
            <div>
              <p className="mb-2 text-xs font-medium text-stone-500">
                เลือกข้อความตัวอย่าง (คลิกเพื่อเติมแล้วแก้ต่อได้เลย)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => handleApplyTemplate(tpl)}
                    className="cursor-pointer rounded-xl border border-stone-200 bg-brand-cream/60 px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:border-brand-red/40 hover:bg-brand-blush/60 hover:text-brand-red"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="announcement-title"
                className="mb-1.5 block text-sm font-medium text-stone-800"
              >
                หัวข้อประกาศ
              </label>
              <input
                id="announcement-title"
                type="text"
                maxLength={120}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (errorMessage) setErrorMessage("");
                }}
                placeholder="เช่น ประกาศจากทางร้าน / โปรโมชันวันนี้!"
                className="w-full rounded-xl border border-stone-200 bg-brand-cream/40 px-3.5 py-2.5 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-brand-red focus:bg-white"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-stone-800">
                  ข้อความประชาสัมพันธ์{" "}
                  {enabled && <span className="text-brand-red">*</span>}
                </span>
                <span className="text-xs text-stone-400">
                  ปรับตัวอักษร สี และแทรกรูปภาพได้
                </span>
              </div>
              <AnnouncementRichEditor
                value={message}
                onChange={(nextHtml) => {
                  setMessage(nextHtml);
                  if (errorMessage) setErrorMessage("");
                }}
                onError={(msg) => setErrorMessage(msg)}
              />
            </div>
          </div>

          {/* Action footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-6">
            <p className="text-xs text-stone-500 tabular-nums">
              {isDirty
                ? "มีการแก้ไขที่ยังไม่บันทึก"
                : `อัปเดตล่าสุด: ${formatUpdatedAtTH(saved?.updatedAt)}`}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              {saved?.enabled && !isDirty && (
                <button
                  type="button"
                  disabled={reshowing || saving}
                  onClick={handleForceReshow}
                  title="เพิ่มรอบประกาศเพื่อให้ลูกค้าที่เคยกดปิดไปแล้วเห็นป๊อปอัปนี้อีกครั้ง"
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 transition hover:bg-brand-cream disabled:opacity-60 sm:text-sm"
                >
                  {reshowing ? (
                    <LoadingSpinnerIcon className="h-4 w-4 animate-spin" />
                  ) : (
                    <ReshowIcon className="h-4 w-4 text-brand-red" />
                  )}
                  <span>เด้งให้ทุกคนเห็นอีกครั้ง</span>
                </button>
              )}

              {isDirty && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleReset}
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
                <span>บันทึกประกาศ</span>
              </button>
            </div>
          </div>
        </form>

        {/* Live Popup Preview */}
        <aside className="rounded-2xl border border-brand-sand bg-white p-5 shadow-xs lg:col-span-2">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-stone-500">
              ตัวอย่างป๊อปอัปที่ลูกค้าจะเห็น
            </p>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                enabled
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-stone-100 text-stone-500"
              }`}
            >
              {enabled ? "กำลังแสดงผล" : "ปิดแสดงผลอยู่"}
            </span>
          </div>

          {/* Mock backdrop frame */}
          <div className="rounded-2xl bg-stone-900/15 p-4 sm:p-5">
            <div className="relative overflow-hidden rounded-2xl bg-white shadow-lg ring-1 ring-stone-200/80">
              <div className="flex items-start justify-between gap-3 bg-brand-red px-5 py-4 text-white">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
                    <MegaphoneIcon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-rose-100">
                      ประกาศจากทางร้าน
                    </p>
                    <h3 className="text-base font-bold leading-snug">
                      {title.trim() || "ประกาศจากทางร้าน"}
                    </h3>
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/15 text-white"
                >
                  <CloseIcon className="h-4 w-4" />
                </span>
              </div>

              <div className="space-y-4 p-5">
                {hasAnnouncementContent(message) ? (
                  <div
                    className="max-h-72 space-y-2 overflow-y-auto text-sm leading-relaxed text-stone-700 [&_blockquote]:border-l-4 [&_blockquote]:border-brand-red/40 [&_blockquote]:pl-3 [&_blockquote]:italic [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-stone-900 [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-stone-900 [&_hr]:my-3 [&_hr]:border-brand-sand [&_img]:mx-auto [&_img]:my-2.5 [&_img]:max-h-56 [&_img]:w-full [&_img]:rounded-xl [&_img]:border [&_img]:border-brand-sand [&_img]:bg-brand-cream/40 [&_img]:object-contain [&_li]:my-0.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:min-h-[1em] [&_ul]:list-disc [&_ul]:pl-5"
                    dangerouslySetInnerHTML={{
                      __html: sanitizeAnnouncementHtmlForRender(message),
                    }}
                  />
                ) : (
                  <div className="flex items-center gap-2 rounded-xl bg-brand-cream/70 px-3.5 py-3 text-xs text-stone-500">
                    <BellIcon className="h-4 w-4 shrink-0 text-stone-400" />
                    <span>พิมพ์ข้อความหรือแทรกรูปภาพทางด้านซ้ายเพื่อดูตัวอย่างป๊อปอัปที่นี่</span>
                  </div>
                )}

                <div className="pt-1">
                  <div className="w-full rounded-xl bg-brand-red py-2.5 text-center text-sm font-semibold text-white">
                    รับทราบ
                  </div>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
