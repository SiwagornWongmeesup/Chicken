import { Bell as CustomerAlertsIcon } from "lucide-react";

export default function AdminCustomerAlertsPage() {
  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl">
          แจ้งเตือนลูกค้า
        </h1>
        <p className="mt-2 text-base text-stone-600 sm:text-lg">
          จัดการข้อความประกาศหน้าร้านและการแจ้งเตือนสถานะสำหรับลูกค้า
        </p>
      </div>

      <div className="rounded-3xl border border-brand-sand bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-blush text-brand-red">
            <CustomerAlertsIcon className="h-7 w-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-semibold text-stone-900 sm:text-2xl">
              โครงหน้าแจ้งเตือนลูกค้าพร้อมเชื่อมต่อ API
            </h2>
            <p className="max-w-2xl text-base leading-relaxed text-stone-600 sm:text-lg">
              ส่วนนี้จะใช้ตั้งข้อความประกาศหน้าร้าน (เช่น วันหยุดร้าน โปรโมชัน หรือแจ้งเวลาส่งล่าช้า)
              เพื่อให้ลูกค้าเห็นทันทีเมื่อเปิดหน้าสั่งอาหาร
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
