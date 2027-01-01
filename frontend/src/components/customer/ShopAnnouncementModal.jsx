"use client";

import { useEffect, useMemo } from "react";
import { Megaphone as MegaphoneIcon, X as CloseIcon } from "lucide-react";
import {
  hasAnnouncementContent,
  sanitizeAnnouncementHtmlForRender,
} from "@/services/adminAlertService";

export default function ShopAnnouncementModal({
  shopName = "Luckyahome",
  announcement,
  onClose,
}) {
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  const sanitizedHtml = useMemo(
    () => sanitizeAnnouncementHtmlForRender(announcement?.message || ""),
    [announcement?.message]
  );

  if (!announcement?.enabled || !hasAnnouncementContent(sanitizedHtml)) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shop-announcement-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-stone-200/80"
      >
        <div className="flex items-start justify-between gap-3 bg-brand-red px-5 py-4 text-white sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/15">
              <MegaphoneIcon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-rose-100">
                ประกาศจาก {shopName}
              </p>
              <h2
                id="shop-announcement-title"
                className="text-base font-bold leading-snug sm:text-lg"
              >
                {announcement.title?.trim() || "ประกาศจากทางร้าน"}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดประกาศ"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-5 sm:p-6">
          <div
            className="max-h-[58vh] space-y-2.5 overflow-y-auto text-sm leading-relaxed text-stone-700 sm:text-base [&_blockquote]:border-l-4 [&_blockquote]:border-brand-red/40 [&_blockquote]:pl-3 [&_blockquote]:italic [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-stone-900 sm:[&_h2]:text-xl [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-stone-900 [&_hr]:my-3 [&_hr]:border-brand-sand [&_img]:mx-auto [&_img]:my-3 [&_img]:max-h-72 [&_img]:w-full [&_img]:rounded-2xl [&_img]:border [&_img]:border-brand-sand [&_img]:bg-brand-cream/40 [&_img]:object-contain [&_li]:my-0.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:min-h-[1em] [&_ul]:list-disc [&_ul]:pl-5"
            dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
          />

          <button
            type="button"
            onClick={onClose}
            className="w-full cursor-pointer rounded-2xl bg-brand-red py-3 text-sm font-bold text-white shadow-xs transition hover:bg-brand-red-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red focus-visible:ring-offset-2 sm:text-base"
          >
            รับทราบ
          </button>
        </div>
      </div>
    </div>
  );
}
