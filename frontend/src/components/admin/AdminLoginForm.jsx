"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle as ErrorAlertIcon,
  ArrowLeft as BackArrowIcon,
  CheckCircle2 as SuccessIcon,
  Eye as ShowPasswordIcon,
  EyeOff as HidePasswordIcon,
  Loader2 as LoadingSpinnerIcon,
  Lock as PasswordLockIcon,
  Mail as EmailIcon,
} from "lucide-react";
import { loginAdmin } from "../../services/adminAuthService";

export default function AdminLoginForm({
  onLoginSuccess,
  onForgotPassword,
  notice = "",
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("กรุณากรอกอีเมลและรหัสผ่านให้ครบถ้วน");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("กรุณากรอกรูปแบบอีเมลที่ถูกต้อง (เช่น admin@example.com)");
      return;
    }

    setSubmitting(true);
    try {
      const data = await loginAdmin({
        email: trimmedEmail,
        password,
      });
      onLoginSuccess?.(data.admin);
    } catch (err) {
      setError(err.message || "เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-3xl border border-brand-sand bg-white p-6 shadow-xl shadow-stone-900/5 sm:p-8">
      <div className="mb-6 flex flex-col items-center text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-brand-sand bg-brand-cream p-2 shadow-sm">
          <img
            src="/images/logo.png"
            alt="Luckyahome"
            className="h-full w-full object-contain"
          />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">
          เข้าสู่ระบบแอดมิน
        </h1>
        <p className="mt-1 text-sm text-stone-500">
          สำหรับแม่ค้าและผู้ดูแลร้านเพื่อจัดการคิวออเดอร์และเมนู
        </p>
      </div>

      {notice && (
        <div
          role="status"
          className="mb-4 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <SuccessIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <ErrorAlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label
            htmlFor="admin-email"
            className="mb-1.5 block text-sm font-medium text-stone-700"
          >
            อีเมลแอดมิน
          </label>
          <div className="relative">
            <EmailIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              id="admin-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={submitting}
              placeholder="admin@example.com"
              className="w-full rounded-2xl border border-stone-200 bg-stone-50/70 py-3 pl-10 pr-4 text-sm text-stone-900 placeholder:text-stone-400 transition focus:border-brand-red focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-red/10 disabled:opacity-60"
            />
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <label
              htmlFor="admin-password"
              className="block text-sm font-medium text-stone-700"
            >
              รหัสผ่าน
            </label>
            <button
              type="button"
              onClick={onForgotPassword}
              disabled={submitting}
              className="text-xs font-medium text-brand-red transition hover:text-brand-red-dark hover:underline focus:outline-none disabled:opacity-60"
            >
              ลืมรหัสผ่าน?
            </button>
          </div>
          <div className="relative">
            <PasswordLockIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              id="admin-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={submitting}
              placeholder="กรอกรหัสผ่านของคุณ"
              className="w-full rounded-2xl border border-stone-200 bg-stone-50/70 py-3 pl-10 pr-11 text-sm text-stone-900 placeholder:text-stone-400 transition focus:border-brand-red focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-red/10 disabled:opacity-60"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
            >
              {showPassword ? (
                <HidePasswordIcon className="h-4 w-4" />
              ) : (
                <ShowPasswordIcon className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-red px-4 py-3.5 text-sm font-semibold text-white shadow-md shadow-brand-red/20 transition hover:bg-brand-red-dark focus:outline-none focus:ring-4 focus:ring-brand-red/20 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? (
            <>
              <LoadingSpinnerIcon className="h-4 w-4 animate-spin" />
              กำลังเข้าสู่ระบบ...
            </>
          ) : (
            "เข้าสู่ระบบ"
          )}
        </button>
      </form>

      <div className="mt-6 border-t border-brand-sand pt-4 text-center">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 transition hover:text-brand-red"
        >
          <BackArrowIcon className="h-3.5 w-3.5" />
          กลับไปหน้าร้านสั่งอาหาร
        </Link>
      </div>
    </div>
  );
}
