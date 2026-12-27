"use client";

import { useEffect, useState } from "react";
import { ArrowUp as ArrowUpIcon } from "lucide-react";

const SHOW_AFTER_SCROLL_Y = 120;

export default function ScrollToTopButton({
  hasFloatingCartBar = false,
  isOverlayOpen = false,
}) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const scrollTop =
        window.scrollY || document.documentElement.scrollTop || 0;
      setIsVisible(scrollTop > SHOW_AFTER_SCROLL_Y);
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  if (!isVisible || isOverlayOpen) return null;

  const handleScrollToTop = () => {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  };

  return (
    <button
      type="button"
      onClick={handleScrollToTop}
      aria-label="กลับขึ้นด้านบน"
      title="กลับขึ้นด้านบน"
      className={`fixed right-4 z-40 flex h-11 w-11 items-center justify-center rounded-full bg-stone-900/90 text-white shadow-lg transition hover:bg-brand-red active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-red lg:right-6 lg:bottom-6 ${
        hasFloatingCartBar
          ? "bottom-[calc(8.75rem+env(safe-area-inset-bottom))]"
          : "bottom-[calc(5rem+env(safe-area-inset-bottom))]"
      }`}
    >
      <ArrowUpIcon className="h-5 w-5" />
    </button>
  );
}
