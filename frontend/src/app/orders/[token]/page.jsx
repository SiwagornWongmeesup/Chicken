"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, SearchX } from "lucide-react";
import OrderStatusTracker from "@/components/customer/OrderStatusTracker";
import { getOrderByToken } from "@/services/orderService";

const ACTIVE_POLL_STATUSES = new Set(["pending", "preparing", "ready", "delivering"]);

export default function OrderTrackingPage() {
  const params = useParams();
  const token = Array.isArray(params?.token) ? params.token[0] : params?.token;

  const [order, setOrder] = useState(undefined);
  const [lastUpdatedAt, setLastUpdatedAt] = useState(null);

  const loadOrder = useCallback(() => {
    if (!token) {
      setOrder(null);
      return;
    }
    setOrder(getOrderByToken(token));
    setLastUpdatedAt(new Date().toISOString());
  }, [token]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  // Auto-refresh status every 15 seconds while the order is still in progress
  useEffect(() => {
    if (!order || !ACTIVE_POLL_STATUSES.has(order.status)) return;
    const timer = window.setInterval(() => {
      loadOrder();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [order, loadOrder]);

  if (order === undefined) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-brand-cream p-6">
        <p className="text-sm font-medium text-stone-600">กำลังโหลดข้อมูลออเดอร์...</p>
      </main>
    );
  }

  if (!order) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-brand-cream p-6">
        <div className="w-full max-w-md rounded-3xl border border-rose-100 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-blush text-brand-red">
            <SearchX className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-stone-900">ไม่พบข้อมูลออเดอร์</h1>
          <p className="mt-1.5 text-sm text-stone-600">
            ลิงก์ติดตามออเดอร์นี้อาจไม่ถูกต้องหรือถูกล้างข้อมูลออกจากเบราว์เซอร์แล้ว
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-brand-red px-6 py-3 text-sm font-bold text-white transition hover:bg-brand-red-dark"
          >
            <ArrowLeft className="h-4 w-4" />
            กลับไปหน้าสั่งอาหาร
          </Link>
        </div>
      </main>
    );
  }

  return (
    <OrderStatusTracker
      order={order}
      lastUpdatedAt={lastUpdatedAt}
      onRefresh={loadOrder}
    />
  );
}
