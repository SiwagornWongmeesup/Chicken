"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
} from "lucide-react";
import {
  requestPasswordResetOtp,
  resetAdminPassword,
} from "../../services/adminAuthService";

export default function AdminForgotPasswordForm({
  onBackToLogin,
  onResetSuccess,
}) {
  const [step, setStep] = useState("request"); // "request" | "verify"
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [infoMessage, setInfoMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  async function handleRequestOtp(event) {
    event.preventDefault();
    setError("");
    setInfoMessage("");

    const normalizedEmail = email.trim();
    if (!normalizedEmail) {
      setError("กรุณากรอกอีเมลแอดมินที่ใช้ลงทะเบียน");
      return;
    }

    setSubmitting(true);
    try {
      const data = await requestPasswordResetOtp({ email: normalizedEmail });
      setEmail(normalizedEmail);
      setInfoMessage(
        data.message ||
          "หากอีเมลนี้อยู่ในระบบ เราได้ส่งรหัส OTP 6 หลักไปยังอีเมลของคุณแล้ว"
      );
      setCooldown(Number(data.cooldownSeconds) || 60);
      setStep("verify");
    } catch (err) {
      setError(err.message || "ไม่สามารถส่งรหัส OTP ได้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendOtp() {
    if (cooldown > 0 || resending) return;
    setError("");
    setResending(true);
    try {
      const data = await requestPasswordResetOtp({ email: email.trim() });
      setInfoMessage(
        data.message || "ส่งรหัส OTP ใหม่ไปยังอีเมลของคุณเรียบร้อยแล้ว"
      );
      setCooldown(Number(data.cooldownSeconds) || 60);
    } catch (err) {
      setError(err.message || "ไม่สามารถส่งรหัส OTP ใหม่ได้ กรุณาลองอีกครั้ง");
    } finally {
      setResending(false);
    }
  }

  async function handleResetPassword(event) {
    event.preventDefault();
    setError("");

    const cleanedOtp = otp.replace(/\D/g, "");
    if (cleanedOtp.length !== 6) {
      setError("กรุณากรอกรหัส OTP ตัวเลข 6 หลักให้ครบถ้วน");
      return;
    }
    if (newPassword.length < 8) {
      setError("รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน");
      return;
    }

    setSubmitting(true);
    try {
      const data = await resetAdminPassword({
        email: email.trim(),
        otp: cleanedOtp,
        newPassword,
      });
      onResetSuccess?.(
        data.message || "ตั้งรหัสผ่านใหม่เรียบร้อยแล้ว กรุณาเข้าสู่ระบบ"
      );
    } catch (err) {
      setError(err.message || "ไม่สามารถตั้งรหัสผ่านใหม่ได้ กรุณาลองอีกครั้ง");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-3xl border border-brand-sand bg-white p-6 shadow-xl shadow-stone-900/5 sm:p-8">
      <div className="mb-6 flex flex-col items-center text-center">
        <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-blush text-brand-red">
          <KeyRound className="h-7 w-7" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">
          รีเซ็ตรหัสผ่านแอดมิน
        </h1>
        <p className="mt-1 text-sm text-stone-500">
          {step === "request"
            ? "กรอกอีเมลแอดมินเพื่อรับรหัส OTP 6 หลักสำหรับยืนยันตัวตน"
            : "กรอกรหัส OTP 6 หลักที่ได้รับทางอีเมลและตั้งรหัสผ่านใหม่"}
        </p>

        <div className="mt-4 flex items-center gap-2 text-xs font-medium">
          <span
            className={`rounded-full px-3 py-1 ${
              step === "request"
                ? "bg-brand-red text-white"
                : "bg-emerald-100 text-emerald-800"
            }`}
          >
            1. กรอกอีเมล
          </span>
          <span className="text-stone-300">→</span>
          <span
            className={`rounded-full px-3 py-1 ${
              step === "verify"
                ? "bg-brand-red text-white"
                : "bg-stone-100 text-stone-500"
            }`}
          >
            2. ยืนยัน OTP
          </span>
        </div>
      </div>

      {infoMessage && (
        <div
          role="status"
          className="mb-4 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <span>{infoMessage}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {step === "request" ? (
        <form onSubmit={handleRequestOtp} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="reset-email"
              className="mb-1.5 block text-sm font-medium text-stone-700"
            >
              อีเมลแอดมิน
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                id="reset-email"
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

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-red px-4 py-3.5 text-sm font-semibold text-white shadow-md shadow-brand-red/20 transition hover:bg-brand-red-dark focus:outline-none focus:ring-4 focus:ring-brand-red/20 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                กำลังส่งรหัส OTP...
              </>
            ) : (
              "ส่งรหัส OTP ไปที่อีเมล"
            )}
          </button>
        </form>
      ) : (
        <form onSubmit={handleResetPassword} className="space-y-4" noValidate>
          <div className="flex items-center justify-between rounded-2xl border border-brand-sand bg-brand-cream px-4 py-2.5 text-xs">
            <span className="truncate text-stone-600">
              ส่งไปที่: <strong className="text-stone-900">{email}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                setStep("request");
                setOtp("");
                setError("");
                setInfoMessage("");
              }}
              className="ml-2 shrink-0 font-medium text-brand-red hover:underline"
            >
              เปลี่ยนอีเมล
            </button>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="reset-otp"
                className="block text-sm font-medium text-stone-700"
              >
                รหัส OTP 6 หลัก
              </label>
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={cooldown > 0 || resending}
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-red transition hover:text-brand-red-dark disabled:cursor-not-allowed disabled:text-stone-400"
              >
                <RefreshCw
                  className={`h-3 w-3 ${resending ? "animate-spin" : ""}`}
                />
                {cooldown > 0
                  ? `ส่งใหม่ได้ใน ${cooldown} วิ`
                  : "ส่งรหัส OTP อีกครั้ง"}
              </button>
            </div>
            <input
              id="reset-otp"
              name="otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              disabled={submitting}
              placeholder="000000"
              className="w-full rounded-2xl border border-stone-200 bg-stone-50/70 px-4 py-3 text-center text-xl font-bold tracking-[0.5em] text-stone-900 placeholder:tracking-[0.5em] placeholder:text-stone-300 transition focus:border-brand-red focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-red/10 disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="reset-new-password"
              className="mb-1.5 block text-sm font-medium text-stone-700"
            >
              รหัสผ่านใหม่ (อย่างน้อย 8 ตัวอักษร)
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                id="reset-new-password"
                name="newPassword"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={submitting}
                placeholder="ตั้งรหัสผ่านใหม่"
                className="w-full rounded-2xl border border-stone-200 bg-stone-50/70 py-3 pl-10 pr-11 text-sm text-stone-900 placeholder:text-stone-400 transition focus:border-brand-red focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-red/10 disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="reset-confirm-password"
              className="mb-1.5 block text-sm font-medium text-stone-700"
            >
              ยืนยันรหัสผ่านใหม่
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                id="reset-confirm-password"
                name="confirmPassword"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={submitting}
                placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
                className="w-full rounded-2xl border border-stone-200 bg-stone-50/70 py-3 pl-10 pr-4 text-sm text-stone-900 placeholder:text-stone-400 transition focus:border-brand-red focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-red/10 disabled:opacity-60"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-red px-4 py-3.5 text-sm font-semibold text-white shadow-md shadow-brand-red/20 transition hover:bg-brand-red-dark focus:outline-none focus:ring-4 focus:ring-brand-red/20 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                กำลังบันทึกข้อมูล...
              </>
            ) : (
              "ยืนยันและตั้งรหัสผ่านใหม่"
            )}
          </button>
        </form>
      )}

      <div className="mt-6 border-t border-brand-sand pt-4 text-center">
        <button
          type="button"
          onClick={onBackToLogin}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 transition hover:text-brand-red"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          กลับไปหน้าเข้าสู่ระบบ
        </button>
      </div>
    </div>
  );
}
