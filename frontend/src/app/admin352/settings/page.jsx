import { Settings as SettingsIcon } from "lucide-react";

export default function AdminSettingsPage() {
  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl">
          ตั้งค่าร้านค้า
        </h1>
        <p className="mt-2 text-base text-stone-600 sm:text-lg">
          เปิด-ปิดรับออเดอร์ ชื่อร้าน คำโปรย บัญชีธนาคาร และการแจ้งเตือน LINE ร้านค้า
        </p>
      </div>

      <div className="rounded-3xl border border-brand-sand bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-blush text-brand-red">
            <SettingsIcon className="h-7 w-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-semibold text-stone-900 sm:text-2xl">
              โครงหน้าตั้งค่าร้านค้าพร้อมเชื่อมต่อ API
            </h2>
            <p className="max-w-2xl text-base leading-relaxed text-stone-600 sm:text-lg">
              ส่วนนี้จะเชื่อมต่อกับตารางตั้งค่าร้าน (shop_settings)
              เพื่อให้เปิด-ปิดหน้าร้าน อัปเดตเลขบัญชีรับโอน และตั้งค่าการแจ้งเตือนร้านค้าได้โดยไม่ต้องแก้โค้ด
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
