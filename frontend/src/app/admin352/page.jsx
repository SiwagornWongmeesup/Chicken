import Link from "next/link";
import {
  ArrowRight as ArrowRightIcon,
  Home as HomeIcon,
} from "lucide-react";

export default function AdminHomePage() {
  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl">
          หน้าหลัก
        </h1>
        <p className="mt-2 text-base text-stone-600 sm:text-lg">
          ภาพรวมร้าน Lucky_ahome ประจำวัน คิวรอปัจจุบัน และทางลัดเข้าสู่การทำงานหลัก
        </p>
      </div>

      <div className="rounded-3xl border border-brand-sand bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-blush text-brand-red">
            <HomeIcon className="h-7 w-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-semibold text-stone-900 sm:text-2xl">
              โครงหน้าหลักพร้อมเชื่อมต่อข้อมูลสรุปประจำวัน
            </h2>
            <p className="max-w-2xl text-base leading-relaxed text-stone-600 sm:text-lg">
              ส่วนนี้จะสรุปสถานะร้านเปิด-ปิด จำนวนคิวที่รอตรวจสลิปและกำลังทำ
              ยอดขายวันนี้ และรีวิวล่าสุดจากลูกค้าไว้ในหน้าเดียว
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3 border-t border-brand-sand pt-5">
          <Link
            href="/admin352/orders"
            className="inline-flex items-center gap-2 rounded-xl bg-brand-red px-5 py-3 text-base font-semibold text-white transition hover:bg-brand-red-dark"
          >
            ไปที่รายการออเดอร์
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
          <Link
            href="/admin352/dashboard"
            className="inline-flex items-center gap-2 rounded-xl border border-stone-200 px-5 py-3 text-base font-medium text-stone-700 transition hover:bg-stone-50"
          >
            ดูสรุปยอดขาย
          </Link>
        </div>
      </div>
    </section>
  );
}
