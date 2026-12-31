import { Wallet as FinanceIcon } from "lucide-react";

export default function AdminFinancePage() {
  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl">
          รายรับ-รายจ่าย และต้นทุน
        </h1>
        <p className="mt-2 text-base text-stone-600 sm:text-lg">
          บันทึกรายจ่ายวัตถุดิบ แพ็กเกจจิ้ง ค่าส่ง และคำนวณกำไรสุทธิของร้าน
        </p>
      </div>

      <div className="rounded-3xl border border-brand-sand bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-blush text-brand-red">
            <FinanceIcon className="h-7 w-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-xl font-semibold text-stone-900 sm:text-2xl">
              โครงหน้ารายรับ-รายจ่ายพร้อมเชื่อมต่อฐานข้อมูล
            </h2>
            <p className="max-w-2xl text-base leading-relaxed text-stone-600 sm:text-lg">
              ส่วนนี้จะแสดงยอดรายรับจากออเดอร์เทียบกับรายจ่ายที่บันทึกไว้
              พร้อมฟอร์มบันทึกรายการซื้อของและตารางคำนวณต้นทุน-กำไรต่อเมนู
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
