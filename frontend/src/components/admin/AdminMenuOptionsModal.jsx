"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle as AlertCircleIcon,
  Check as CheckIcon,
  CopyPlus as ImportGroupIcon,
  Layers as LayersIcon,
  Loader2 as LoadingSpinnerIcon,
  Pencil as EditIcon,
  Plus as PlusIcon,
  Search as SearchIcon,
  Trash2 as DeleteIcon,
  X as CloseIcon,
} from "lucide-react";
import {
  cloneAdminOptionGroups,
  createAdminOption,
  createAdminOptionGroup,
  deleteAdminOption,
  deleteAdminOptionGroup,
  toggleAdminOptionAvailability,
  updateAdminOption,
  updateAdminOptionGroup,
} from "@/services/adminMenuService";

function formatGroupRuleLabel(group) {
  if (group.selectionType === "single") {
    return group.isRequired ? "บังคับเลือก 1 อย่าง" : "เลือกได้สูงสุด 1 อย่าง";
  }
  const min = group.minSelections ?? 0;
  const max = group.maxSelections;
  if (min > 0 && max !== null) {
    return min === max
      ? `บังคับเลือก ${min} อย่าง`
      : `บังคับเลือก ${min}–${max} อย่าง`;
  }
  if (min > 0) {
    return `บังคับเลือกอย่างน้อย ${min} อย่าง`;
  }
  if (max !== null) {
    return `เลือกเพิ่มได้สูงสุด ${max} อย่าง`;
  }
  return "เลือกเพิ่มได้ไม่จำกัด";
}

function formatExtraPrice(amount) {
  const numeric = Number(amount || 0);
  if (numeric <= 0) return "ฟรี";
  return `+฿${numeric.toLocaleString("th-TH")}`;
}

function buildOptionGroupSignature(group) {
  const optionsSig = (group.options || [])
    .map(
      (opt) =>
        `${(opt.name || "").trim().toLowerCase()}:${Number(opt.extraPrice || 0)}:${Boolean(opt.allowQuantity)}:${(opt.unitLabel || "").trim().toLowerCase()}:${Boolean(opt.isExclusive)}`
    )
    .join(",");

  return [
    (group.name || "").trim().toLowerCase(),
    group.selectionType,
    Boolean(group.isRequired),
    Number(group.minSelections ?? 0),
    group.maxSelections === null ? "null" : Number(group.maxSelections),
    optionsSig,
  ].join("|");
}

export default function AdminMenuOptionsModal({
  item,
  allMenuItems = [],
  onClose,
  onCatalogChanged,
}) {
  const optionGroups = item?.optionGroups || [];

  // Clone from existing template state
  const [showTemplatePicker, setShowTemplatePicker] = useState(false);
  const [templateSearch, setTemplateSearch] = useState("");
  const [selectedTemplateIds, setSelectedTemplateIds] = useState(() => new Set());
  const [cloningTemplates, setCloningTemplates] = useState(false);

  // Group form state (create or edit)
  const [groupFormMode, setGroupFormMode] = useState(null); // null | "create" | number (groupId)
  const [groupName, setGroupName] = useState("");
  const [groupSelectionType, setGroupSelectionType] = useState("single");
  const [groupIsRequired, setGroupIsRequired] = useState(true);
  const [groupMin, setGroupMin] = useState("1");
  const [groupMax, setGroupMax] = useState("2");
  const [groupSortOrder, setGroupSortOrder] = useState("");
  const [savingGroup, setSavingGroup] = useState(false);

  // Option form state (create under groupId OR edit optionId)
  const [optionFormTarget, setOptionFormTarget] = useState(null); // null | { mode: "create", groupId } | { mode: "edit", groupId, optionId }
  const [optName, setOptName] = useState("");
  const [optExtraPrice, setOptExtraPrice] = useState("0");
  const [optAllowQuantity, setOptAllowQuantity] = useState(false);
  const [optUnitLabel, setOptUnitLabel] = useState("");
  const [optIsExclusive, setOptIsExclusive] = useState(false);
  const [optIsAvailable, setOptIsAvailable] = useState(true);
  const [optSortOrder, setOptSortOrder] = useState("");
  const [savingOption, setSavingOption] = useState(false);

  const [togglingOptionId, setTogglingOptionId] = useState(null);
  const [confirmDeleteGroupId, setConfirmDeleteGroupId] = useState(null);
  const [deletingGroupId, setDeletingGroupId] = useState(null);
  const [confirmDeleteOptionId, setConfirmDeleteOptionId] = useState(null);
  const [deletingOptionId, setDeletingOptionId] = useState(null);

  const [errorMessage, setErrorMessage] = useState("");

  const existingGroupNameSet = useMemo(() => {
    const set = new Set();
    for (const g of optionGroups) {
      set.add((g.name || "").trim().toLowerCase());
    }
    return set;
  }, [optionGroups]);

  const existingGroupTemplates = useMemo(() => {
    const bySignature = new Map();

    for (const menuItem of allMenuItems) {
      for (const group of menuItem.optionGroups || []) {
        if (!group.options || group.options.length === 0) continue;
        const sig = buildOptionGroupSignature(group);
        const existing = bySignature.get(sig);
        if (existing) {
          existing.usedCount += 1;
        } else {
          bySignature.set(sig, {
            sourceGroupId: group.id,
            group,
            sampleMenuName: menuItem.name,
            usedCount: 1,
          });
        }
      }
    }

    return Array.from(bySignature.values()).sort(
      (a, b) =>
        b.usedCount - a.usedCount ||
        a.group.sortOrder - b.group.sortOrder ||
        a.group.name.localeCompare(b.group.name, "th")
    );
  }, [allMenuItems]);

  const filteredTemplates = useMemo(() => {
    const keyword = templateSearch.trim().toLowerCase();
    if (!keyword) return existingGroupTemplates;

    return existingGroupTemplates.filter(({ group }) => {
      if ((group.name || "").toLowerCase().includes(keyword)) return true;
      return (group.options || []).some((opt) =>
        (opt.name || "").toLowerCase().includes(keyword)
      );
    });
  }, [existingGroupTemplates, templateSearch]);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  function openTemplatePicker() {
    setShowTemplatePicker((prev) => !prev);
    setGroupFormMode(null);
    setOptionFormTarget(null);
    setErrorMessage("");
  }

  function toggleTemplateSelection(sourceGroupId) {
    setSelectedTemplateIds((prev) => {
      const next = new Set(prev);
      if (next.has(sourceGroupId)) {
        next.delete(sourceGroupId);
      } else {
        next.add(sourceGroupId);
      }
      return next;
    });
  }

  async function handleImportSelectedTemplates() {
    if (selectedTemplateIds.size === 0 || cloningTemplates) return;

    setCloningTemplates(true);
    setErrorMessage("");
    try {
      const ids = Array.from(selectedTemplateIds);
      const cloned = await cloneAdminOptionGroups(item.id, ids);
      setSelectedTemplateIds(new Set());
      setShowTemplatePicker(false);
      setTemplateSearch("");
      await onCatalogChanged(
        `นำเข้ากลุ่มตัวเลือก ${cloned.length} กลุ่มพร้อมตัวเลือกย่อยทั้งหมดเรียบร้อยแล้ว`
      );
    } catch (err) {
      setErrorMessage(
        err?.message || "ไม่สามารถนำเข้ากลุ่มตัวเลือกได้ กรุณาลองใหม่อีกครั้ง"
      );
    } finally {
      setCloningTemplates(false);
    }
  }

  function openCreateGroupForm() {
    setShowTemplatePicker(false);
    setGroupFormMode("create");
    setGroupName("");
    setGroupSelectionType("single");
    setGroupIsRequired(true);
    setGroupMin("1");
    setGroupMax("2");
    setGroupSortOrder("");
    setOptionFormTarget(null);
    setErrorMessage("");
  }

  function openEditGroupForm(group) {
    setShowTemplatePicker(false);
    setGroupFormMode(group.id);
    setGroupName(group.name);
    setGroupSelectionType(group.selectionType);
    setGroupIsRequired(Boolean(group.isRequired));
    setGroupMin(String(group.minSelections ?? 0));
    setGroupMax(group.maxSelections === null ? "" : String(group.maxSelections));
    setGroupSortOrder(String(group.sortOrder ?? 1));
    setOptionFormTarget(null);
    setConfirmDeleteGroupId(null);
    setErrorMessage("");
  }

  async function handleSubmitGroup(event) {
    event.preventDefault();
    const trimmed = groupName.trim();
    if (!trimmed) {
      setErrorMessage("กรุณาระบุชื่อกลุ่มตัวเลือกเสริม");
      return;
    }

    setSavingGroup(true);
    setErrorMessage("");
    try {
      const payload = {
        name: trimmed,
        selectionType: groupSelectionType,
        isRequired: groupIsRequired,
      };

      if (groupSelectionType === "multiple") {
        payload.minSelections = groupMin.trim() === "" ? 0 : Number(groupMin);
        payload.maxSelections = groupMax.trim() === "" ? null : Number(groupMax);
      }

      if (groupSortOrder.trim() !== "") {
        payload.sortOrder = Number(groupSortOrder);
      }

      if (groupFormMode === "create") {
        const created = await createAdminOptionGroup(item.id, payload);
        setGroupFormMode(null);
        await onCatalogChanged(`เพิ่มกลุ่มตัวเลือก "${created.name}" แล้ว`);
      } else {
        const updated = await updateAdminOptionGroup(groupFormMode, payload);
        setGroupFormMode(null);
        await onCatalogChanged(`อัปเดตกลุ่มตัวเลือก "${updated.name}" แล้ว`);
      }
    } catch (err) {
      setErrorMessage(err?.message || "ไม่สามารถบันทึกกลุ่มตัวเลือกได้");
    } finally {
      setSavingGroup(false);
    }
  }

  async function handleDeleteGroup(group) {
    setDeletingGroupId(group.id);
    setErrorMessage("");
    try {
      await deleteAdminOptionGroup(group.id);
      setConfirmDeleteGroupId(null);
      await onCatalogChanged(`ลบกลุ่มตัวเลือก "${group.name}" เรียบร้อยแล้ว`);
    } catch (err) {
      setErrorMessage(err?.message || "ไม่สามารถลบกลุ่มตัวเลือกได้");
    } finally {
      setDeletingGroupId(null);
    }
  }

  function openCreateOptionForm(groupId) {
    setShowTemplatePicker(false);
    setOptionFormTarget({ mode: "create", groupId });
    setOptName("");
    setOptExtraPrice("0");
    setOptAllowQuantity(false);
    setOptUnitLabel("");
    setOptIsExclusive(false);
    setOptIsAvailable(true);
    setOptSortOrder("");
    setGroupFormMode(null);
    setErrorMessage("");
  }

  function openEditOptionForm(groupId, option) {
    setShowTemplatePicker(false);
    setOptionFormTarget({ mode: "edit", groupId, optionId: option.id });
    setOptName(option.name);
    setOptExtraPrice(String(option.extraPrice ?? 0));
    setOptAllowQuantity(Boolean(option.allowQuantity));
    setOptUnitLabel(option.unitLabel || "");
    setOptIsExclusive(Boolean(option.isExclusive));
    setOptIsAvailable(Boolean(option.isAvailable));
    setOptSortOrder(String(option.sortOrder ?? 1));
    setGroupFormMode(null);
    setConfirmDeleteOptionId(null);
    setErrorMessage("");
  }

  async function handleSubmitOption(event) {
    event.preventDefault();
    if (!optionFormTarget) return;

    const trimmed = optName.trim();
    if (!trimmed) {
      setErrorMessage("กรุณาระบุชื่อตัวเลือกย่อย");
      return;
    }

    const numericPrice = Number(optExtraPrice || 0);
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      setErrorMessage("ราคาเพิ่มต้องเป็นตัวเลขตั้งแต่ 0 บาทขึ้นไป");
      return;
    }

    setSavingOption(true);
    setErrorMessage("");
    try {
      const payload = {
        name: trimmed,
        extraPrice: numericPrice,
        allowQuantity: optAllowQuantity,
        unitLabel: optAllowQuantity ? optUnitLabel.trim() : "",
        isExclusive: optIsExclusive,
        isAvailable: optIsAvailable,
      };
      if (optSortOrder.trim() !== "") {
        payload.sortOrder = Number(optSortOrder);
      }

      if (optionFormTarget.mode === "create") {
        const created = await createAdminOption(optionFormTarget.groupId, payload);
        setOptionFormTarget(null);
        await onCatalogChanged(`เพิ่มตัวเลือก "${created.name}" แล้ว`);
      } else {
        const updated = await updateAdminOption(optionFormTarget.optionId, payload);
        setOptionFormTarget(null);
        await onCatalogChanged(`อัปเดตตัวเลือก "${updated.name}" แล้ว`);
      }
    } catch (err) {
      setErrorMessage(err?.message || "ไม่สามารถบันทึกตัวเลือกย่อยได้");
    } finally {
      setSavingOption(false);
    }
  }

  async function handleToggleOptionAvailable(option) {
    if (togglingOptionId !== null) return;
    setTogglingOptionId(option.id);
    setErrorMessage("");
    try {
      const updated = await toggleAdminOptionAvailability(
        option.id,
        !option.isAvailable
      );
      await onCatalogChanged(
        updated.isAvailable
          ? `เปิดขายตัวเลือก "${updated.name}" แล้ว`
          : `ปิดตัวเลือก "${updated.name}" (หมดชั่วคราว) แล้ว`
      );
    } catch (err) {
      setErrorMessage(err?.message || "ไม่สามารถเปลี่ยนสถานะตัวเลือกได้");
    } finally {
      setTogglingOptionId(null);
    }
  }

  async function handleDeleteOption(option) {
    setDeletingOptionId(option.id);
    setErrorMessage("");
    try {
      await deleteAdminOption(option.id);
      setConfirmDeleteOptionId(null);
      await onCatalogChanged(`ลบตัวเลือก "${option.name}" แล้ว`);
    } catch (err) {
      setErrorMessage(err?.message || "ไม่สามารถลบตัวเลือกย่อยได้");
    } finally {
      setDeletingOptionId(null);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="options-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4 backdrop-blur-[2px]"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-brand-sand bg-white shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-brand-sand px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2
              id="options-modal-title"
              className="truncate text-xl font-bold text-stone-900"
            >
              ตัวเลือกเสริม (Add-ons)
            </h2>
            <p className="mt-0.5 truncate text-sm text-stone-500">
              เมนู: <span className="font-semibold text-stone-800">{item?.name}</span>{" "}
              • {optionGroups.length} กลุ่มตัวเลือก
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {existingGroupTemplates.length > 0 && (
              <button
                type="button"
                onClick={openTemplatePicker}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                  showTemplatePicker
                    ? "border-brand-red bg-brand-blush text-brand-red"
                    : "border-brand-sand bg-white text-stone-800 hover:border-brand-red/40 hover:bg-brand-cream"
                }`}
              >
                <ImportGroupIcon className="h-4 w-4 text-brand-red" />
                <span>เลือกจากกลุ่มเดิม</span>
              </button>
            )}
            <button
              type="button"
              onClick={openCreateGroupForm}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-brand-red px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-brand-red-dark sm:text-sm"
            >
              <PlusIcon className="h-4 w-4" />
              <span>สร้างกลุ่มใหม่</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่างจัดการ Add-ons"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-stone-500 transition hover:bg-stone-100 hover:text-stone-800"
            >
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-brand-blush px-4 py-3 text-sm font-medium text-brand-red"
            >
              <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Import from existing option groups panel */}
          {showTemplatePicker && (
            <div className="space-y-3.5 rounded-2xl border border-brand-red/30 bg-brand-cream/70 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-stone-900">
                    เลือกจากกลุ่มตัวเลือกที่มีอยู่แล้วในร้าน
                  </p>
                  <p className="mt-0.5 text-xs text-stone-600">
                    ติ๊กเลือกได้หลายกลุ่ม ระบบจะคัดลอกทั้งกลุ่มและตัวเลือกซอส/ผงเขย่าข้างในมาให้ครบในครั้งเดียว
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTemplatePicker(false)}
                  className="cursor-pointer text-xs font-medium text-stone-500 hover:text-stone-800"
                >
                  ปิดแผงเลือก
                </button>
              </div>

              <div className="relative">
                <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={templateSearch}
                  onChange={(e) => setTemplateSearch(e.target.value)}
                  placeholder="ค้นหาชื่อกลุ่มหรือชื่อซอส/ผงเขย่า เช่น ซอส, ผงเขย่า, ชีส..."
                  className="w-full rounded-xl border border-stone-200 bg-white py-2 pl-9 pr-3.5 text-sm text-stone-900 outline-none placeholder:text-stone-400 focus:border-brand-red"
                />
              </div>

              {filteredTemplates.length === 0 ? (
                <div className="rounded-xl border border-dashed border-stone-300 bg-white/80 px-4 py-6 text-center text-xs text-stone-500">
                  ไม่พบกลุ่มตัวเลือกที่ตรงกับ "{templateSearch}"
                </div>
              ) : (
                <ul className="max-h-64 space-y-2 overflow-y-auto pr-1">
                  {filteredTemplates.map(({ sourceGroupId, group, usedCount }) => {
                    const isChecked = selectedTemplateIds.has(sourceGroupId);
                    const alreadyOnItem = existingGroupNameSet.has(
                      (group.name || "").trim().toLowerCase()
                    );
                    const previewOptions = (group.options || []).slice(0, 6);
                    const remainingCount = Math.max(
                      0,
                      (group.options || []).length - previewOptions.length
                    );

                    return (
                      <li key={sourceGroupId}>
                        <label
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                            isChecked
                              ? "border-brand-red bg-white shadow-xs"
                              : "border-brand-sand bg-white/90 hover:border-stone-300 hover:bg-white"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() =>
                              toggleTemplateSelection(sourceGroupId)
                            }
                            className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded accent-brand-red"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-bold text-stone-900">
                                {group.name}
                              </span>
                              <span className="rounded-full bg-brand-blush px-2 py-0.5 text-[11px] font-semibold text-brand-red">
                                {formatGroupRuleLabel(group)}
                              </span>
                              <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600 tabular-nums">
                                {group.options.length} ตัวเลือก
                              </span>
                              {usedCount > 1 && (
                                <span className="text-[11px] text-stone-400 tabular-nums">
                                  (ใช้อยู่ {usedCount} เมนู)
                                </span>
                              )}
                              {alreadyOnItem && (
                                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                                  มีในเมนูนี้แล้ว
                                </span>
                              )}
                            </div>

                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {previewOptions.map((opt) => (
                                <span
                                  key={opt.id}
                                  className="rounded-md bg-brand-cream px-2 py-0.5 text-[11px] text-stone-700"
                                >
                                  {opt.name}
                                  {opt.extraPrice > 0
                                    ? ` +฿${Number(opt.extraPrice)}`
                                    : ""}
                                </span>
                              ))}
                              {remainingCount > 0 && (
                                <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-500 tabular-nums">
                                  +{remainingCount} ตัวเลือก
                                </span>
                              )}
                            </div>
                          </div>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-brand-sand pt-3">
                <span className="text-xs font-medium text-stone-600 tabular-nums">
                  {selectedTemplateIds.size > 0
                    ? `เลือกแล้ว ${selectedTemplateIds.size} กลุ่ม`
                    : "ติ๊กเลือกกลุ่มที่ต้องการนำเข้าด้านบน"}
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTemplateIds(new Set());
                      setShowTemplatePicker(false);
                    }}
                    disabled={cloningTemplates}
                    className="cursor-pointer rounded-xl border border-stone-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-600 hover:bg-stone-50"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="button"
                    onClick={handleImportSelectedTemplates}
                    disabled={selectedTemplateIds.size === 0 || cloningTemplates}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-brand-red px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-brand-red-dark disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {cloningTemplates ? (
                      <LoadingSpinnerIcon className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ImportGroupIcon className="h-3.5 w-3.5" />
                    )}
                    <span>
                      นำเข้ากลุ่มที่เลือก
                      {selectedTemplateIds.size > 0
                        ? ` (${selectedTemplateIds.size})`
                        : ""}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Create / Edit Group Inline Form */}
          {groupFormMode !== null && (
            <form
              onSubmit={handleSubmitGroup}
              className="space-y-3.5 rounded-2xl border border-brand-red/30 bg-brand-cream/70 p-4"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-stone-900">
                  {groupFormMode === "create"
                    ? "เพิ่มกลุ่มตัวเลือกเสริมใหม่"
                    : "แก้ไขกลุ่มตัวเลือกเสริม"}
                </p>
                <button
                  type="button"
                  onClick={() => setGroupFormMode(null)}
                  className="cursor-pointer text-xs font-medium text-stone-500 hover:text-stone-800"
                >
                  ปิดฟอร์ม
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-6">
                  <label className="mb-1 block text-xs font-semibold text-stone-700">
                    ชื่อกลุ่มตัวเลือก *
                  </label>
                  <input
                    type="text"
                    required
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    placeholder="เช่น เลือกผงเขย่า, เลือกซอสราด"
                    maxLength={120}
                    className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm text-stone-900 outline-none focus:border-brand-red"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="mb-1 block text-xs font-semibold text-stone-700">
                    รูปแบบการเลือก
                  </label>
                  <select
                    value={groupSelectionType}
                    onChange={(e) => setGroupSelectionType(e.target.value)}
                    className="w-full cursor-pointer rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 outline-none focus:border-brand-red"
                  >
                    <option value="single">เลือกได้ 1 อย่าง</option>
                    <option value="multiple">เลือกได้หลายอย่าง</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold text-stone-700">
                    ลำดับ
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={9999}
                    value={groupSortOrder}
                    onChange={(e) => setGroupSortOrder(e.target.value)}
                    placeholder="อัตโนมัติ"
                    className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 tabular-nums outline-none focus:border-brand-red"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-stone-800">
                  <input
                    type="checkbox"
                    checked={groupIsRequired}
                    onChange={(e) => setGroupIsRequired(e.target.checked)}
                    className="h-4 w-4 rounded accent-brand-red"
                  />
                  <span>บังคับลูกค้าเลือก</span>
                </label>

                {groupSelectionType === "multiple" && (
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-700">
                      <span>ขั้นต่ำ</span>
                      <input
                        type="number"
                        min={0}
                        max={99}
                        value={groupMin}
                        onChange={(e) => setGroupMin(e.target.value)}
                        className="w-16 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs tabular-nums outline-none focus:border-brand-red"
                      />
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-700">
                      <span>สูงสุด</span>
                      <input
                        type="number"
                        min={1}
                        max={99}
                        value={groupMax}
                        onChange={(e) => setGroupMax(e.target.value)}
                        placeholder="ไม่จำกัด"
                        className="w-20 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs tabular-nums outline-none focus:border-brand-red"
                      />
                    </label>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setGroupFormMode(null)}
                  disabled={savingGroup}
                  className="cursor-pointer rounded-xl border border-stone-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-600 hover:bg-stone-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingGroup}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-brand-red px-4 py-1.5 text-xs font-semibold text-white hover:bg-brand-red-dark disabled:opacity-60"
                >
                  {savingGroup ? (
                    <LoadingSpinnerIcon className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckIcon className="h-3.5 w-3.5" />
                  )}
                  <span>บันทึกกลุ่มตัวเลือก</span>
                </button>
              </div>
            </form>
          )}

          {/* Groups List */}
          {optionGroups.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 px-6 py-12 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-cream text-stone-500">
                <LayersIcon className="h-5 w-5" />
              </div>
              <p className="mt-3 text-sm font-semibold text-stone-800">
                เมนูนี้ยังไม่มีกลุ่มตัวเลือกเสริม
              </p>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-stone-500">
                สามารถดึงกลุ่มตัวเลือกที่มีอยู่แล้วในร้าน (เช่น ผงเขย่า หรือ ซอสราดฟรี) มาใช้ได้ทันทีโดยไม่ต้องพิมพ์ตัวเลือกทีละอัน หรือสร้างกลุ่มใหม่เองก็ได้
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {existingGroupTemplates.length > 0 && !showTemplatePicker && (
                  <button
                    type="button"
                    onClick={openTemplatePicker}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-brand-red px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-red-dark"
                  >
                    <ImportGroupIcon className="h-4 w-4" />
                    <span>เลือกจากกลุ่มที่มีอยู่แล้ว</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={openCreateGroupForm}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-700 transition hover:bg-stone-50"
                >
                  <PlusIcon className="h-4 w-4" />
                  <span>สร้างกลุ่มใหม่เอง</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {optionGroups.map((group) => {
                const isConfirmingDeleteGroup = confirmDeleteGroupId === group.id;
                const isDeletingGroup = deletingGroupId === group.id;
                const isOptionFormInThisGroup =
                  optionFormTarget && optionFormTarget.groupId === group.id;

                return (
                  <section
                    key={group.id}
                    className="overflow-hidden rounded-2xl border border-brand-sand bg-white"
                  >
                    {/* Group Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-sand bg-brand-cream/55 px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-lg bg-white px-1.5 text-xs font-semibold text-stone-600 tabular-nums">
                          #{group.sortOrder}
                        </span>
                        <h3 className="text-sm font-bold text-stone-900">
                          {group.name}
                        </h3>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            group.isRequired
                              ? "bg-brand-blush text-brand-red"
                              : "bg-stone-200/80 text-stone-700"
                          }`}
                        >
                          {formatGroupRuleLabel(group)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {isConfirmingDeleteGroup ? (
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-medium text-brand-red">
                              ลบกลุ่มนี้และตัวเลือกทั้งหมด?
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteGroup(group)}
                              disabled={isDeletingGroup}
                              className="cursor-pointer rounded-lg bg-brand-red px-2.5 py-1 text-xs font-semibold text-white hover:bg-brand-red-dark disabled:opacity-60"
                            >
                              {isDeletingGroup ? "กำลังลบ..." : "ยืนยันลบ"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteGroupId(null)}
                              disabled={isDeletingGroup}
                              className="cursor-pointer rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-medium text-stone-600"
                            >
                              ยกเลิก
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => openCreateOptionForm(group.id)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-brand-red/30 bg-white px-2.5 py-1 text-xs font-semibold text-brand-red transition hover:bg-brand-blush/60"
                            >
                              <PlusIcon className="h-3.5 w-3.5" />
                              <span>เพิ่มตัวเลือก</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditGroupForm(group)}
                              aria-label={`แก้ไขกลุ่ม ${group.name}`}
                              className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-white p-1.5 text-stone-600 transition hover:bg-stone-50"
                            >
                              <EditIcon className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteGroupId(group.id)}
                              aria-label={`ลบกลุ่ม ${group.name}`}
                              className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-white p-1.5 text-stone-500 transition hover:border-rose-200 hover:bg-brand-blush hover:text-brand-red"
                            >
                              <DeleteIcon className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Option Create / Edit Form inside this group */}
                    {isOptionFormInThisGroup && (
                      <form
                        onSubmit={handleSubmitOption}
                        className="space-y-3 border-b border-brand-sand bg-stone-50/90 px-4 py-3.5"
                      >
                        <p className="text-xs font-bold text-stone-800">
                          {optionFormTarget.mode === "create"
                            ? `เพิ่มตัวเลือกย่อยใน "${group.name}"`
                            : "แก้ไขตัวเลือกย่อย"}
                        </p>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                          <div className="sm:col-span-6">
                            <label className="mb-1 block text-xs font-medium text-stone-600">
                              ชื่อตัวเลือก *
                            </label>
                            <input
                              type="text"
                              required
                              value={optName}
                              onChange={(e) => setOptName(e.target.value)}
                              placeholder="เช่น ชีส, ซอสหม่าล่า, ไม่เขย่า"
                              maxLength={120}
                              className="w-full rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-sm text-stone-900 outline-none focus:border-brand-red"
                            />
                          </div>

                          <div className="sm:col-span-3">
                            <label className="mb-1 block text-xs font-medium text-stone-600">
                              ราคาเพิ่ม (บาท)
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={100000}
                              step="1"
                              value={optExtraPrice}
                              onChange={(e) => setOptExtraPrice(e.target.value)}
                              className="w-full rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-sm text-stone-900 tabular-nums outline-none focus:border-brand-red"
                            />
                          </div>

                          <div className="sm:col-span-3">
                            <label className="mb-1 block text-xs font-medium text-stone-600">
                              ลำดับ
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={9999}
                              value={optSortOrder}
                              onChange={(e) => setOptSortOrder(e.target.value)}
                              placeholder="อัตโนมัติ"
                              className="w-full rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-sm text-stone-900 tabular-nums outline-none focus:border-brand-red"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-4">
                          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-stone-700">
                            <input
                              type="checkbox"
                              checked={optAllowQuantity}
                              onChange={(e) => setOptAllowQuantity(e.target.checked)}
                              className="h-4 w-4 rounded accent-brand-red"
                            />
                            <span>ระบุจำนวนได้ (เช่น กดเพิ่มหลายกระปุก)</span>
                          </label>

                          {optAllowQuantity && (
                            <input
                              type="text"
                              value={optUnitLabel}
                              onChange={(e) => setOptUnitLabel(e.target.value)}
                              placeholder="หน่วย เช่น กระปุก"
                              maxLength={30}
                              className="w-36 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs outline-none focus:border-brand-red"
                            />
                          )}

                          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-stone-700">
                            <input
                              type="checkbox"
                              checked={optIsExclusive}
                              onChange={(e) => setOptIsExclusive(e.target.checked)}
                              className="h-4 w-4 rounded accent-brand-red"
                            />
                            <span>ไม่เลือกรวมกับตัวอื่น (เช่น ไม่เขย่า)</span>
                          </label>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-stone-700">
                            <input
                              type="checkbox"
                              checked={optIsAvailable}
                              onChange={(e) => setOptIsAvailable(e.target.checked)}
                              className="h-4 w-4 rounded accent-brand-red"
                            />
                            <span>พร้อมใช้งาน</span>
                          </label>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setOptionFormTarget(null)}
                              disabled={savingOption}
                              className="cursor-pointer rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-600 hover:bg-stone-50"
                            >
                              ยกเลิก
                            </button>
                            <button
                              type="submit"
                              disabled={savingOption}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-brand-red px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-red-dark disabled:opacity-60"
                            >
                              {savingOption ? (
                                <LoadingSpinnerIcon className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <CheckIcon className="h-3.5 w-3.5" />
                              )}
                              <span>บันทึกตัวเลือก</span>
                            </button>
                          </div>
                        </div>
                      </form>
                    )}

                    {/* Options list */}
                    {group.options.length === 0 ? (
                      <div className="px-4 py-5 text-center text-xs text-stone-500">
                        ยังไม่มีตัวเลือกย่อยในกลุ่มนี้ กดปุ่ม "+ เพิ่มตัวเลือก" ด้านบน
                      </div>
                    ) : (
                      <ul className="divide-y divide-brand-sand/70">
                        {group.options.map((opt) => {
                          const isToggling = togglingOptionId === opt.id;
                          const isConfirmingDelOpt =
                            confirmDeleteOptionId === opt.id;
                          const isDeletingOpt = deletingOptionId === opt.id;

                          return (
                            <li
                              key={opt.id}
                              className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
                            >
                              <div className="flex min-w-0 flex-wrap items-center gap-2">
                                <span
                                  className={`text-sm font-medium ${
                                    opt.isAvailable
                                      ? "text-stone-900"
                                      : "text-stone-400 line-through"
                                  }`}
                                >
                                  {opt.name}
                                </span>
                                <span
                                  className={`text-xs font-semibold tabular-nums ${
                                    opt.extraPrice > 0
                                      ? "text-brand-red"
                                      : "text-stone-500"
                                  }`}
                                >
                                  {formatExtraPrice(opt.extraPrice)}
                                </span>
                                {opt.allowQuantity && (
                                  <span className="rounded-md bg-stone-100 px-1.5 py-0.5 text-[11px] font-medium text-stone-600">
                                    ระบุจำนวน{opt.unitLabel ? ` (${opt.unitLabel})` : ""}
                                  </span>
                                )}
                                {opt.isExclusive && (
                                  <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">
                                    เลือกเดี่ยว
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5">
                                {isConfirmingDelOpt ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteOption(opt)}
                                      disabled={isDeletingOpt}
                                      className="cursor-pointer rounded-lg bg-brand-red px-2 py-1 text-xs font-semibold text-white hover:bg-brand-red-dark"
                                    >
                                      {isDeletingOpt ? "กำลังลบ..." : "ลบ"}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteOptionId(null)}
                                      disabled={isDeletingOpt}
                                      className="cursor-pointer rounded-lg border border-stone-200 px-2 py-1 text-xs text-stone-600"
                                    >
                                      ยกเลิก
                                    </button>
                                  </div>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      role="switch"
                                      aria-checked={opt.isAvailable}
                                      disabled={isToggling}
                                      onClick={() =>
                                        handleToggleOptionAvailable(opt)
                                      }
                                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition disabled:opacity-50 ${
                                        opt.isAvailable
                                          ? "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                                          : "bg-stone-100 text-stone-500 hover:bg-stone-200"
                                      }`}
                                    >
                                      <span
                                        className={`h-2 w-2 rounded-full ${
                                          opt.isAvailable
                                            ? "bg-emerald-500"
                                            : "bg-stone-400"
                                        }`}
                                      />
                                      <span>
                                        {opt.isAvailable ? "พร้อมใช้" : "หมด"}
                                      </span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        openEditOptionForm(group.id, opt)
                                      }
                                      aria-label={`แก้ไข ${opt.name}`}
                                      className="cursor-pointer rounded-lg p-1.5 text-stone-500 transition hover:bg-stone-100 hover:text-stone-800"
                                    >
                                      <EditIcon className="h-3.5 w-3.5" />
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        setConfirmDeleteOptionId(opt.id)
                                      }
                                      aria-label={`ลบ ${opt.name}`}
                                      className="cursor-pointer rounded-lg p-1.5 text-stone-400 transition hover:bg-brand-blush hover:text-brand-red"
                                    >
                                      <DeleteIcon className="h-3.5 w-3.5" />
                                    </button>
                                  </>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
