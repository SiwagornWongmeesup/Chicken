"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle as AlertCircleIcon,
  Check as CheckIcon,
  Eye as VisibleIcon,
  EyeOff as HiddenIcon,
  FolderPlus as AddCategoryIcon,
  Loader2 as LoadingSpinnerIcon,
  Pencil as EditIcon,
  Trash2 as DeleteIcon,
  X as CloseIcon,
} from "lucide-react";
import {
  createAdminCategory,
  deleteAdminCategory,
  updateAdminCategory,
} from "@/services/adminMenuService";

export default function AdminMenuCategoryModal({
  categories,
  onClose,
  onCatalogChanged,
}) {
  const [newName, setNewName] = useState("");
  const [newSortOrder, setNewSortOrder] = useState("");
  const [newIsActive, setNewIsActive] = useState(true);
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [editSortOrder, setEditSortOrder] = useState("1");
  const [editIsActive, setEditIsActive] = useState(true);
  const [savingId, setSavingId] = useState(null);

  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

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

  async function handleCreateCategory(event) {
    event.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      setErrorMessage("กรุณาระบุชื่อหมวดหมู่ก่อนเพิ่ม");
      return;
    }

    setCreating(true);
    setErrorMessage("");
    try {
      const payload = {
        name: trimmed,
        isActive: newIsActive,
      };
      if (newSortOrder.trim() !== "") {
        payload.sortOrder = Number(newSortOrder);
      }

      const created = await createAdminCategory(payload);
      setNewName("");
      setNewSortOrder("");
      setNewIsActive(true);
      await onCatalogChanged(`เพิ่มหมวดหมู่ "${created.name}" เรียบร้อยแล้ว`);
    } catch (err) {
      setErrorMessage(err?.message || "ไม่สามารถเพิ่มหมวดหมู่ได้");
    } finally {
      setCreating(false);
    }
  }

  function startEdit(category) {
    setEditingId(category.id);
    setEditName(category.name);
    setEditSortOrder(String(category.sortOrder ?? 1));
    setEditIsActive(Boolean(category.isActive));
    setConfirmDeleteId(null);
    setErrorMessage("");
  }

  function cancelEdit() {
    setEditingId(null);
    setErrorMessage("");
  }

  async function handleSaveEdit(categoryId) {
    const trimmed = editName.trim();
    if (!trimmed) {
      setErrorMessage("กรุณาระบุชื่อหมวดหมู่");
      return;
    }

    setSavingId(categoryId);
    setErrorMessage("");
    try {
      const updated = await updateAdminCategory(categoryId, {
        name: trimmed,
        sortOrder: editSortOrder.trim() === "" ? 0 : Number(editSortOrder),
        isActive: editIsActive,
      });
      setEditingId(null);
      await onCatalogChanged(`อัปเดตหมวดหมู่ "${updated.name}" เรียบร้อยแล้ว`);
    } catch (err) {
      setErrorMessage(err?.message || "ไม่สามารถแก้ไขหมวดหมู่ได้");
    } finally {
      setSavingId(null);
    }
  }

  async function handleQuickToggleActive(category) {
    setSavingId(category.id);
    setErrorMessage("");
    try {
      const updated = await updateAdminCategory(category.id, {
        isActive: !category.isActive,
      });
      await onCatalogChanged(
        updated.isActive
          ? `เปิดแสดงหมวดหมู่ "${updated.name}" หน้าร้านแล้ว`
          : `ซ่อนหมวดหมู่ "${updated.name}" จากหน้าร้านชั่วคราวแล้ว`
      );
    } catch (err) {
      setErrorMessage(err?.message || "ไม่สามารถเปลี่ยนสถานะหมวดหมู่ได้");
    } finally {
      setSavingId(null);
    }
  }

  async function handleDeleteCategory(category) {
    setDeletingId(category.id);
    setErrorMessage("");
    try {
      await deleteAdminCategory(category.id);
      setConfirmDeleteId(null);
      await onCatalogChanged(`ลบหมวดหมู่ "${category.name}" เรียบร้อยแล้ว`);
    } catch (err) {
      setErrorMessage(err?.message || "ไม่สามารถลบหมวดหมู่ได้");
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="category-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4 backdrop-blur-[2px]"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-brand-sand bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-brand-sand px-5 py-4 sm:px-6">
          <div>
            <h2
              id="category-modal-title"
              className="text-xl font-bold text-stone-900"
            >
              จัดการหมวดหมู่เมนู
            </h2>
            <p className="mt-0.5 text-sm text-stone-500">
              เพิ่ม แก้ชื่อ ปรับลำดับ หรือซ่อนหมวดหมู่ชั่วคราวจากหน้าร้าน
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างจัดการหมวดหมู่"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-stone-500 transition hover:bg-stone-100 hover:text-stone-800"
          >
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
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

          {/* Create category form */}
          <form
            onSubmit={handleCreateCategory}
            className="rounded-2xl border border-brand-sand bg-brand-cream/60 p-4"
          >
            <p className="text-sm font-semibold text-stone-800">
              เพิ่มหมวดหมู่ใหม่
            </p>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-6">
                <label className="mb-1 block text-xs font-medium text-stone-600">
                  ชื่อหมวดหมู่
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="เช่น ของทอด, เครื่องดื่ม"
                  maxLength={100}
                  className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-brand-red"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-medium text-stone-600">
                  ลำดับแสดง
                </label>
                <input
                  type="number"
                  min={0}
                  max={9999}
                  value={newSortOrder}
                  onChange={(e) => setNewSortOrder(e.target.value)}
                  placeholder="อัตโนมัติ"
                  className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 tabular-nums outline-none transition placeholder:text-stone-400 focus:border-brand-red"
                />
              </div>

              <div className="flex items-end sm:col-span-3">
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-brand-red px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-red-dark disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {creating ? (
                    <LoadingSpinnerIcon className="h-4 w-4 animate-spin" />
                  ) : (
                    <AddCategoryIcon className="h-4 w-4" />
                  )}
                  <span>เพิ่มหมวด</span>
                </button>
              </div>
            </div>

            <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-stone-700">
              <input
                type="checkbox"
                checked={newIsActive}
                onChange={(e) => setNewIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-stone-300 accent-brand-red"
              />
              <span>เปิดแสดงหมวดหมู่นี้บนหน้าร้านทันที</span>
            </label>
          </form>

          {/* Existing categories list */}
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <p className="text-sm font-semibold text-stone-800">
                หมวดหมู่ทั้งหมด ({categories.length})
              </p>
              <span className="text-xs text-stone-500">
                หมวดที่มีเมนูอยู่จะไม่สามารถลบได้จนกว่าจะย้ายหรือลบเมนูออก
              </span>
            </div>

            {categories.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-stone-300 px-4 py-8 text-center text-sm text-stone-500">
                ยังไม่มีหมวดหมู่เมนู กรุณาเพิ่มหมวดหมู่ด้านบน
              </div>
            ) : (
              <ul className="divide-y divide-brand-sand rounded-2xl border border-brand-sand bg-white">
                {categories.map((cat) => {
                  const isEditing = editingId === cat.id;
                  const isSaving = savingId === cat.id;
                  const isDeleting = deletingId === cat.id;
                  const isConfirmingDelete = confirmDeleteId === cat.id;

                  return (
                    <li key={cat.id} className="p-3.5 sm:p-4">
                      {isEditing ? (
                        <div className="space-y-3">
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                            <div className="sm:col-span-8">
                              <label className="mb-1 block text-xs font-medium text-stone-600">
                                ชื่อหมวดหมู่
                              </label>
                              <input
                                type="text"
                                value={editName}
                                onChange={(e) => setEditName(e.target.value)}
                                maxLength={100}
                                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm text-stone-900 outline-none focus:border-brand-red"
                              />
                            </div>
                            <div className="sm:col-span-4">
                              <label className="mb-1 block text-xs font-medium text-stone-600">
                                ลำดับแสดง
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={9999}
                                value={editSortOrder}
                                onChange={(e) => setEditSortOrder(e.target.value)}
                                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm text-stone-900 tabular-nums outline-none focus:border-brand-red"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-stone-700">
                              <input
                                type="checkbox"
                                checked={editIsActive}
                                onChange={(e) => setEditIsActive(e.target.checked)}
                                className="h-4 w-4 rounded border-stone-300 accent-brand-red"
                              />
                              <span>เปิดแสดงหมวดหมู่นี้หน้าร้าน</span>
                            </label>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={cancelEdit}
                                disabled={isSaving}
                                className="cursor-pointer rounded-xl border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-600 transition hover:bg-stone-50"
                              >
                                ยกเลิก
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveEdit(cat.id)}
                                disabled={isSaving}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-brand-red px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-red-dark disabled:opacity-60"
                              >
                                {isSaving ? (
                                  <LoadingSpinnerIcon className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <CheckIcon className="h-3.5 w-3.5" />
                                )}
                                <span>บันทึก</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-lg bg-brand-cream px-1.5 text-xs font-semibold text-stone-600 tabular-nums">
                                #{cat.sortOrder}
                              </span>
                              <p
                                className={`text-sm font-semibold ${
                                  cat.isActive
                                    ? "text-stone-900"
                                    : "text-stone-500 line-through"
                                }`}
                              >
                                {cat.name}
                              </p>
                              <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-600 tabular-nums">
                                {cat.itemCount} เมนู
                              </span>
                              {!cat.isActive && (
                                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                                  ซ่อนอยู่
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {isConfirmingDelete ? (
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-medium text-brand-red">
                                  ยืนยันลบ?
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteCategory(cat)}
                                  disabled={isDeleting}
                                  className="cursor-pointer rounded-lg bg-brand-red px-2.5 py-1 text-xs font-semibold text-white hover:bg-brand-red-dark disabled:opacity-60"
                                >
                                  {isDeleting ? "กำลังลบ..." : "ลบเลย"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  disabled={isDeleting}
                                  className="cursor-pointer rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-medium text-stone-600 hover:bg-stone-50"
                                >
                                  ยกเลิก
                                </button>
                              </div>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleQuickToggleActive(cat)}
                                  disabled={isSaving}
                                  title={
                                    cat.isActive
                                      ? "ซ่อนหมวดหมู่จากหน้าร้าน"
                                      : "เปิดแสดงหมวดหมู่หน้าร้าน"
                                  }
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-50 disabled:opacity-50"
                                >
                                  {isSaving ? (
                                    <LoadingSpinnerIcon className="h-3.5 w-3.5 animate-spin" />
                                  ) : cat.isActive ? (
                                    <VisibleIcon className="h-3.5 w-3.5 text-emerald-600" />
                                  ) : (
                                    <HiddenIcon className="h-3.5 w-3.5 text-stone-400" />
                                  )}
                                  <span>{cat.isActive ? "แสดง" : "ซ่อน"}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => startEdit(cat)}
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-stone-200 px-2.5 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-50"
                                >
                                  <EditIcon className="h-3.5 w-3.5" />
                                  <span>แก้</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    if (cat.itemCount > 0) {
                                      setErrorMessage(
                                        `หมวดหมู่ "${cat.name}" ยังมีเมนูอยู่ ${cat.itemCount} รายการ กรุณาย้ายหรือลบเมนูออกก่อนลบหมวดหมู่`
                                      );
                                      return;
                                    }
                                    setErrorMessage("");
                                    setConfirmDeleteId(cat.id);
                                  }}
                                  title={
                                    cat.itemCount > 0
                                      ? "ไม่สามารถลบหมวดที่ยังมีเมนูอยู่"
                                      : "ลบหมวดหมู่"
                                  }
                                  className={`inline-flex cursor-pointer items-center justify-center rounded-xl border p-1.5 transition ${
                                    cat.itemCount > 0
                                      ? "border-stone-200 text-stone-300 hover:bg-stone-50"
                                      : "border-stone-200 text-stone-500 hover:border-rose-200 hover:bg-brand-blush hover:text-brand-red"
                                  }`}
                                >
                                  <DeleteIcon className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
