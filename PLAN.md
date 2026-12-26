# Project Plan — Luckyahome

เอกสารสรุปบริบท เป้าหมาย กติกาธุรกิจ ขอบเขตฐานข้อมูล และลำดับการพัฒนาของโปรเจกต์ **Luckyahome** สำหรับใช้อ้างอิงร่วมกันในทุกเซสชัน

---

## 1. ภาพรวมและจุดประสงค์ของโปรเจกต์

**Luckyahome** คือเว็บแอปพลิเคชันสำหรับร้านขายข้าวและของทอด (จัดส่งอย่างเดียว) ออกแบบมาเพื่อแก้ปัญหาหน้างานของทั้งฝั่งลูกค้าและฝั่งแม่ค้า/แอดมิน:

- **ฝั่งลูกค้า:**
  - ดูเมนูอาหาร พร้อมตัวเลือกเสริม (Add-ons) และเห็นได้ทันทีว่าขณะนี้มีกี่คิวก่อนหน้า
  - สั่งอาหารได้รวดเร็วโดย **ไม่ต้องสมัครสมาชิก**
  - โอนเงินและแนบสลิปก่อนกดส่งออเดอร์ จากนั้นติดตามสถานะออเดอร์และคิวของตัวเองได้ตลอดเวลา
- **ฝั่งแม่ค้า / แอดมิน:**
  - รับแจ้งเตือนออเดอร์ใหม่ทันทีผ่าน **LINE Messaging API**
  - จัดการคิว ตรวจสลิป อัปเดตสถานะออเดอร์เป็นลำดับขั้น และเปิด/ปิดเมนูที่หมดหรือเปิด/ปิดร้านได้ง่าย
  - ดู **Dashboard สรุปยอดขาย** รายวัน/ย้อนหลัง และสรุปว่าวันนี้ขายเมนูอะไรได้กี่จาน

---

## 2. Tech Stack & แนวทางโครงสร้าง

- **Frontend:** Next.js 15 (App Router, JSX) + React 19 + Tailwind CSS v4 (`frontend/`)
  - หน้าฝั่งลูกค้า (`/`) และหน้าติดตามออเดอร์ (`/orders/[token]`)
  - หน้าฝั่งแอดมิน (`/admin`)
- **Backend:** Node.js + Express 5 + PostgreSQL (`pg`, `node-pg-migrate`) + `zod` (`backend/`)
  - แยก Layer ชัดเจนตาม `AGENTS.md`: `routes/` → `controllers/` → `services/` → `repositories/`
- **Notification:** LINE Messaging API (ตั้งค่า env ไว้แล้วใน `backend/.env.example`)
- **Image Storage (รูปเมนู & รูปสลิป):**
  - **ระยะแรก (Dev):** เก็บไฟล์ผ่าน `storageService` (local uploads หรือ URL ชั่วคราว) เพื่อให้พัฒนาฟีเจอร์หลักได้เร็ว
  - **ระยะถัดไป (Production):** เปลี่ยนมาใช้ **Cloudflare R2** (ไม่เสียค่า Egress/Bandwidth) โดยแก้เฉพาะชั้น `storageService` เพื่อไม่ให้กระทบส่วนอื่น

---

## 3. Flow การใช้งาน & กติกาทางธุรกิจ (Business Rules)

### 3.1 การรับอาหารและการชำระเงิน
- **จัดส่งอย่างเดียว (Delivery-only):** ไม่มีบริการรับหน้าร้าน ทุกออเดอร์ต้องระบุ **ชื่อผู้รับ, เบอร์โทร, และที่อยู่จัดส่ง**
- **โอนแนบสลิปเท่านั้น:** แสดงยอดรวมและ QR PromptPay ให้ลูกค้าโอนเงินก่อน จากนั้นกรอกข้อมูลผู้รับ + แนบสลิปโอนเงินแล้วกดส่งออเดอร์
- **Add-ons:** รองรับทั้งกลุ่มตัวเลือกแบบ **บังคับเลือก** (เช่น ขนาด, ซอส/ผงเขย่า โดยอาจฟรีหรือเพิ่มเงิน) และกลุ่มตัวเลือกแบบ **เลือกเพิ่มอิสระ** (เช่น ไข่ดาว, ไข่เจียว, เพิ่มท็อปปิ้ง)

### 3.2 กติกาการเข้าคิวและการติดตามสถานะ
- ลูกค้าจะเข้าคิวและเห็นสถานะออเดอร์ได้ **หลังจากแนบสลิปและกดส่งออเดอร์สำเร็จแล้วเท่านั้น**
- ระบบสร้าง `queue_number` เรียงลำดับประจำวัน (`1, 2, 3...` รีเซ็ตทุกวันตามวันที่เวลาไทย `order_date`) และสร้าง `tracking_token` (UUID) เก็บไว้ในเครื่องลูกค้า (`localStorage`) เพื่อให้กลับมาเช็กสถานะได้โดยไม่ต้องล็อกอิน และป้องกันผู้อื่นสุ่มเลขเข้ามาดูข้อมูลส่วนตัว/สลิป
- **การนับคิวรอหน้าร้าน (ก่อนลูกค้าสั่ง):** นับจำนวน `orders` ในวันเดียวกันที่สถานะเป็น `pending` หรือ `preparing`
- **การนับคิวก่อนหน้าของลูกค้า (หลังสั่งแล้ว):** นับจำนวน `orders` ในวันเดียวกันที่ `queue_number < ของตัวเอง` และสถานะเป็น `pending` หรือ `preparing`

### 3.3 สถานะออเดอร์ (`orders.status`) — 6 สถานะ
1. `pending` — รอตรวจสลิป *(เข้าคิวทันทีหลังลูกค้ากดส่งพร้อมสลิป)*
2. `preparing` — กำลังทำ *(แม่ค้าตรวจสลิปแล้วและเริ่มทำอาหาร)*
3. `ready` — ทำเสร็จ *(ออกจากคิวหน้าเตา คิวของลูกค้าคนถัดไปลดลงทันที)*
4. `delivering` — กำลังจัดส่ง
5. `completed` — ส่งสำเร็จ
6. `cancelled` — ยกเลิก *(กรณีสลิปไม่ถูกต้อง/ของหมด พร้อมระบุ `cancel_reason`)*

### 3.4 การแจ้งเตือน LINE และ Dashboard
- **LINE Messaging API:** เมื่อลูกค้ากดส่งออเดอร์พร้อมสลิป ระบบบันทึกออเดอร์และยิงแจ้งเตือนเข้า LINE แม่ค้าทันที พร้อมเก็บเวลาที่ส่งสำเร็จใน `line_notified_at` (ช่วง Dev ส่งเป็นข้อความสรุป + ลิงก์จัดการ และเมื่อต่อ Cloudflare R2/HTTPS แล้วสามารถแนบรูปสลิปในข้อความ LINE ได้)
- **Dashboard สรุปยอดขาย:** คำนวณจากตาราง `orders` + `order_items` โดยตรง (ไม่ทำตารางสรุปแยกเพื่อป้องกันข้อมูลคลาดเคลื่อน) โดยใช้ข้อมูล Snapshot ใน `order_items` เพื่อให้ยอดขายย้อนหลังไม่เปลี่ยนแม้มีการแก้ราคาหรือลบเมนูภายหลัง

---

## 4. ขอบเขตฐานข้อมูล (PostgreSQL — 8 ตาราง)

1. **`admins`** — บัญชีแอดมิน/แม่ค้า
   - `id`, `username` (UNIQUE), `password_hash`, `display_name`, `created_at`, `updated_at`
2. **`shop_settings`** — ตั้งค่าร้าน (1 แถวหลัก `id = 1`)
   - `id`, `shop_name`, `is_open`, `promptpay_id`, `promptpay_name`, `delivery_fee`, `announcement`, `updated_at`
3. **`categories`** — หมวดหมู่เมนู (เช่น เมนูข้าว, ของทอด, เครื่องดื่ม)
   - `id`, `name`, `sort_order`, `is_active`, `created_at`, `updated_at`
4. **`menu_items`** — รายการอาหาร
   - `id`, `category_id` (FK → `categories`), `name`, `description`, `price`, `image_url`, `is_available`, `sort_order`, `created_at`, `updated_at`
5. **`menu_option_groups`** — กลุ่มตัวเลือก Add-ons ของแต่ละเมนู
   - `id`, `menu_item_id` (FK → `menu_items`), `name`, `is_required` (boolean), `selection_type` (`single` | `multiple`), `sort_order`, `created_at`, `updated_at`
6. **`menu_options`** — ตัวเลือกย่อยในแต่ละกลุ่ม
   - `id`, `group_id` (FK → `menu_option_groups`), `name`, `extra_price`, `is_available`, `sort_order`, `created_at`, `updated_at`
7. **`orders`** — ออเดอร์, เลขคิวประจำวัน, สลิป, ที่อยู่จัดส่ง, และสถานะ
   - `id`, `order_date`, `queue_number` (`UNIQUE(order_date, queue_number)`), `tracking_token` (UNIQUE)
   - `customer_name`, `customer_phone`, `delivery_address`, `customer_note`
   - `subtotal_amount`, `delivery_fee`, `total_amount`, `slip_image_url`
   - `status` (`pending` | `preparing` | `ready` | `delivering` | `completed` | `cancelled`), `cancel_reason`
   - `line_notified_at`, `preparing_at`, `ready_at`, `delivering_at`, `completed_at`, `cancelled_at`
   - `created_at`, `updated_at`
8. **`order_items`** — รายละเอียดอาหารในแต่ละออเดอร์ (Snapshot)
   - `id`, `order_id` (FK → `orders`), `menu_item_id` (FK → `menu_items`, `ON DELETE SET NULL`)
   - `item_name_snapshot`, `unit_price_snapshot`, `options_snapshot` (`JSONB`), `item_note`, `quantity`, `line_total`

---

## 5. ลำดับการพัฒนา (Development Roadmap)

- [ ] **Phase 1: Database Schema & Migration**
  - สร้าง SQL Migration แรกสำหรับทั้ง 8 ตาราง + Constraint + Index + แถวตั้งต้นของ `shop_settings`
- [ ] **Phase 2: Backend Core APIs (แยก Layer ตาม `AGENTS.md`)**
  - API ร้าน & เมนู (ดึงเมนูพร้อม Add-ons, นับคิวรอปัจจุบัน)
  - API สร้างออเดอร์พร้อมอัปโหลดสลิป (ผ่าน `storageService` แบบ local ชั่วคราว) + สร้างคิวประจำวัน + `tracking_token`
  - API ติดตามสถานะออเดอร์ของลูกค้าด้วย `tracking_token`
- [ ] **Phase 3: Admin Authentication & Management APIs**
  - ระบบล็อกอินแอดมิน
  - API จัดการเมนู/หมวดหมู่/Add-ons/สถานะของหมด และเปิด-ปิดร้าน
  - API จัดการคิวและเปลี่ยนสถานะออเดอร์ (`pending` → `preparing` → `ready` → `delivering` → `completed` / `cancelled`)
  - API Dashboard สรุปยอดขายรายวันและสรุปยอดขายรายเมนู
- [ ] **Phase 4: Frontend (Customer & Admin)**
  - หน้าลูกค้า: ดูคิวรอ, เลือกเมนู + Add-ons, ตะกร้า, หน้า QR PromptPay + กรอกข้อมูลจัดส่ง + แนบสลิป, หน้าติดตามสถานะออเดอร์
  - หน้า Admin (`/admin`): ล็อกอิน, กระดานคิวออเดอร์ + ดูสลิป + ปุ่มเปลี่ยนสถานะ, จัดการเมนู/ร้าน, และหน้า Dashboard สรุปยอดขาย
- [ ] **Phase 5: LINE Messaging API & Cloudflare R2**
  - เชื่อม LINE Messaging API แจ้งเตือนแม่ค้าเมื่อมีออเดอร์ใหม่
  - สลับ `storageService` จาก local uploads ไปใช้ **Cloudflare R2** สำหรับรูปเมนูและสลิปโอนเงินใน Production
