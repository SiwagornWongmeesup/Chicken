"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle as AlertCircleIcon,
  ImagePlus as ImagePlusIcon,
  Loader2 as LoadingSpinnerIcon,
  Trash2 as RemoveImageIcon,
  UtensilsCrossed as MenuFallbackIcon,
  X as CloseIcon,
} from "lucide-react";
import {
  createAdminMenuItem,
  readMenuImageAsDataUrl,
  updateAdminMenuItem,
} from "@/services/adminMenuService";

const QUICK_BADGES = ["ขายดี", "แนะนำ", "ยอดฮิต", "คุ้มสุด", "เมนูใหม่"];

export default function AdminMenuItemModal({
  item,
  categories,
  defaultCategoryId,
  onClose,
  onSaved,
}) {
  const isEditing = Boolean(item);
  const fileInputRef = useRef(null);

  const [name, setName] = useState(item?.name || "");
  const [categoryId, setCategoryId] = useState(
    String(
      item?.categoryId ||
        defaultCategoryId ||
        categories[0]?.id ||
        ""
    )
  );
  const [price, setPrice] = useState(
    item?.price !== undefined ? String(item.price) : ""
  );
  const [badge, setBadge] = useState(item?.badge || "");
  const [sortOrder, setSortOrder] = useState(
    item?.sortOrder !== undefined ? String(item.sortOrder) : ""
  );
  const [description, setDescription] = useState(item?.description || "");
  const [isAvailable, setIsAvailable] = useState(
    item ? Boolean(item.isAvailable) : true
  );

  const [imagePreviewUrl, setImagePreviewUrl] = useState(item?.imageUrl || "");
  const [newImageDataUrl, setNewImageDataUrl] = useState(null);
  const [removeImage, setRemoveImage] = useState(false);

  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  async function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    setErrorMessage("");
    try {
      const dataUrl = await readMenuImageAsDataUrl(file);
      setNewImageDataUrl(dataUrl);
      setImagePreviewUrl(dataUrl);
      setRemoveImage(false);
    } catch (err) {
      setErrorMessage(err?.message || "ไม่สามารถอ่านไฟล์รูปภาพได้");
    } finally {
      event.target.value = "";
    }
  }

  function handleRemoveImage() {
    setImagePreviewUrl("");
    setNewImageDataUrl(null);
    setRemoveImage(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMessage("กรุณาระบุชื่อเมนูอาหาร");
      return;
    }

    if (!categoryId) {
      setErrorMessage("กรุณาเลือกหมวดหมู่ของเมนู");
      return;
    }

    const numericPrice = Number(price);
    if (price.trim() === "" || !Number.isFinite(numericPrice) || numericPrice < 0) {
      setErrorMessage("กรุณาระบุราคาอาหารที่ถูกต้อง (ตั้งแต่ 0 บาทขึ้นไป)");
      return;
    }

    setSaving(true);
    setErrorMessage("");

    try {
      const payload = {
        categoryId: Number(categoryId),
        name: trimmedName,
        description: description.trim(),
        price: numericPrice,
        badge: badge.trim(),
        isAvailable,
      };

      if (sortOrder.trim() !== "") {
        payload.sortOrder = Number(sortOrder);
      }

      if (newImageDataUrl) {
        payload.imageDataUrl = newImageDataUrl;
      } else if (isEditing && removeImage) {
        payload.removeImage = true;
      }

      if (isEditing) {
        const updated = await updateAdminMenuItem(item.id, payload);
        await onSaved(`บันทึกการแก้ไขเมนู "${updated.name}" เรียบร้อยแล้ว`);
      } else {
        const created = await createAdminMenuItem(payload);
        await onSaved(`เพิ่มเมนูใหม่ "${created.name}" เรียบร้อยแล้ว`, {
          createdItem: created,
        });
      }
      onClose();
    } catch (err) {
      setErrorMessage(
        err?.message || "ไม่สามารถบันทึกข้อมูลเมนูได้ กรุณาลองใหม่อีกครั้ง"
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="menu-item-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4 backdrop-blur-[2px]"
      onClick={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-brand-sand bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-brand-sand px-5 py-4 sm:px-6">
          <div>
            <h2
              id="menu-item-modal-title"
              className="text-xl font-bold text-stone-900"
            >
              {isEditing ? "แก้ไขเมนูอาหาร" : "เพิ่มเมนูอาหารใหม่"}
            </h2>
            <p className="mt-0.5 text-sm text-stone-500">
              {isEditing
                ? `กำลังแก้ไข: ${item.name}`
                : "กรอกรายละเอียดเมนู ราคา และอัปโหลดรูปภาพอาหาร"}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="ปิดหน้าต่างฟอร์มเมนู"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-stone-500 transition hover:bg-stone-100 hover:text-stone-800 disabled:opacity-50"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          className="flex flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-brand-blush px-4 py-3 text-sm font-medium text-brand-red"
              >
                <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Image uploader */}
            <div className="flex flex-col gap-4 rounded-2xl border border-brand-sand bg-brand-cream/50 p-4 sm:flex-row sm:items-center">
              <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-brand-sand bg-white">
                {imagePreviewUrl ? (
                  <img
                    src={imagePreviewUrl}
                    alt={name || "ตัวอย่างรูปเมนู"}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <MenuFallbackIcon className="h-8 w-8 text-stone-300" />
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <p className="text-sm font-semibold text-stone-800">
                  รูปภาพเมนูอาหาร
                </p>
                <p className="text-xs leading-relaxed text-stone-500">
                  รองรับไฟล์ JPG, PNG หรือ WEBP ขนาดไม่เกิน 5 MB (แนะนำรูปสี่เหลี่ยมจัตุรัส)
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 transition hover:border-brand-red/40 hover:bg-brand-blush/50 hover:text-brand-red"
                  >
                    <ImagePlusIcon className="h-4 w-4" />
                    <span>{imagePreviewUrl ? "เปลี่ยนรูปภาพ" : "อัปโหลดรูปภาพ"}</span>
                  </button>

                  {imagePreviewUrl && (
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-600 transition hover:border-rose-200 hover:bg-brand-blush hover:text-brand-red"
                    >
                      <RemoveImageIcon className="h-3.5 w-3.5" />
                      <span>ลบรูป</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Name & Category */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="sm:col-span-7">
                <label className="mb-1.5 block text-sm font-semibold text-stone-800">
                  ชื่อเมนูอาหาร <span className="text-brand-red">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={150}
                  placeholder="เช่น ข้าวไก่กรอบเขย่า"
                  className="w-full rounded-2xl border border-stone-200 bg-brand-cream/30 px-4 py-2.5 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-brand-red focus:bg-white"
                />
              </div>

              <div className="sm:col-span-5">
                <label className="mb-1.5 block text-sm font-semibold text-stone-800">
                  หมวดหมู่ <span className="text-brand-red">*</span>
                </label>
                <select
                  required
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full cursor-pointer rounded-2xl border border-stone-200 bg-brand-cream/30 px-3.5 py-2.5 text-sm text-stone-900 outline-none transition focus:border-brand-red focus:bg-white"
                >
                  <option value="" disabled>
                    เลือกหมวดหมู่
                  </option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={String(cat.id)}>
                      {cat.name}
                      {!cat.isActive ? " (ซ่อนอยู่)" : ""}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Price & Sort order */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="sm:col-span-4">
                <label className="mb-1.5 block text-sm font-semibold text-stone-800">
                  ราคา (บาท) <span className="text-brand-red">*</span>
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  max={100000}
                  step="1"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="59"
                  className="w-full rounded-2xl border border-stone-200 bg-brand-cream/30 px-4 py-2.5 text-sm font-semibold text-stone-900 tabular-nums outline-none transition placeholder:font-normal placeholder:text-stone-400 focus:border-brand-red focus:bg-white"
                />
              </div>

              <div className="sm:col-span-5">
                <label className="mb-1.5 block text-sm font-semibold text-stone-800">
                  ป้ายกำกับ (ไม่บังคับ)
                </label>
                <input
                  type="text"
                  value={badge}
                  onChange={(e) => setBadge(e.target.value)}
                  maxLength={50}
                  placeholder="เช่น ขายดี, แนะนำ"
                  className="w-full rounded-2xl border border-stone-200 bg-brand-cream/30 px-4 py-2.5 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-brand-red focus:bg-white"
                />
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {QUICK_BADGES.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setBadge(badge === preset ? "" : preset)}
                      className={`cursor-pointer rounded-lg px-2 py-0.5 text-xs font-medium transition ${
                        badge === preset
                          ? "bg-brand-red text-white"
                          : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-3">
                <label className="mb-1.5 block text-sm font-semibold text-stone-800">
                  ลำดับแสดง
                </label>
                <input
                  type="number"
                  min={0}
                  max={9999}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  placeholder="อัตโนมัติ"
                  className="w-full rounded-2xl border border-stone-200 bg-brand-cream/30 px-3.5 py-2.5 text-sm text-stone-900 tabular-nums outline-none transition placeholder:text-stone-400 focus:border-brand-red focus:bg-white"
                />
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-stone-800">
                คำอธิบายเมนู
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={1000}
                placeholder="อธิบายจุดเด่นของเมนู ส่วนประกอบ หรือจำนวนชิ้นต่อชุด..."
                className="w-full resize-none rounded-2xl border border-stone-200 bg-brand-cream/30 px-4 py-2.5 text-sm leading-relaxed text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-brand-red focus:bg-white"
              />
            </div>

            {/* Availability toggle */}
            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-brand-sand bg-brand-cream/40 px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-stone-800">
                  เปิดขายเมนูนี้หน้าร้าน
                </p>
                <p className="text-xs text-stone-500">
                  หากปิดไว้ ลูกค้าจะเห็นเมนูนี้ขึ้นสถานะ "หมดชั่วคราว" และกดสั่งไม่ได้
                </p>
              </div>
              <input
                type="checkbox"
                checked={isAvailable}
                onChange={(e) => setIsAvailable(e.target.checked)}
                className="h-5 w-5 shrink-0 cursor-pointer rounded accent-brand-red"
              />
            </label>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2.5 border-t border-brand-sand bg-white px-5 py-4 sm:px-6">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="cursor-pointer rounded-2xl border border-stone-200 px-4 py-2.5 text-sm font-semibold text-stone-700 transition hover:bg-stone-50 disabled:opacity-50"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-brand-red px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-red-dark disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving && <LoadingSpinnerIcon className="h-4 w-4 animate-spin" />}
              <span>{isEditing ? "บันทึกการแก้ไข" : "เพิ่มเมนูอาหาร"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
