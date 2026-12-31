"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle as AlertCircleIcon,
  Check as CheckIcon,
  Minus as MinusIcon,
  Plus as PlusIcon,
  UtensilsCrossed as MenuFallbackIcon,
  X as CloseIcon,
} from "lucide-react";

function buildInitialSelections(optionGroups, initialEditItem) {
  const initial = {};

  if (initialEditItem?.selectedOptionIds?.length) {
    // Preserve repeated option IDs (e.g. ไข่ข้น x2)
    const idCounts = new Map();
    for (const rawId of initialEditItem.selectedOptionIds) {
      const id = Number(rawId);
      idCounts.set(id, (idCounts.get(id) || 0) + 1);
    }

    for (const group of optionGroups) {
      const matchedIds = [];
      for (const opt of group.options) {
        const count = opt.isAvailable ? idCounts.get(opt.id) || 0 : 0;
        const limit = opt.allowQuantity ? count : Math.min(1, count);
        for (let i = 0; i < limit; i += 1) {
          matchedIds.push(opt.id);
        }
      }
      if (matchedIds.length > 0) {
        initial[group.id] = matchedIds;
      }
    }
    return initial;
  }

  // Smart default: pre-select first available FREE option in single-choice required groups (e.g. "ปกติ")
  for (const group of optionGroups) {
    if (group.isRequired && group.selectionType === "single") {
      const freeDefault = group.options.find(
        (opt) => opt.isAvailable && opt.extraPrice === 0
      );
      if (freeDefault) {
        initial[group.id] = [freeDefault.id];
      }
    }
  }
  return initial;
}

function getGroupRuleLabel(group) {
  const min = group.minSelections ?? (group.isRequired ? 1 : 0);
  const max = group.maxSelections ?? (group.selectionType === "single" ? 1 : null);

  if (min === 1 && max === 1) return "เลือกได้ 1 อย่าง";
  if (min >= 1 && max !== null) return `เลือกได้ ${min}–${max} อย่าง`;
  if (min === 0 && max !== null) return `เลือกได้สูงสุด ${max} อย่าง`;
  return "เลือกเพิ่มได้ไม่จำกัด";
}

export default function MenuItemModal({
  menuItem,
  initialEditItem = null,
  onClose,
  onConfirmAdd,
}) {
  const optionGroups = useMemo(() => menuItem?.optionGroups || [], [menuItem]);
  const errorRef = useRef(null);

  const [selections, setSelections] = useState(() =>
    buildInitialSelections(optionGroups, initialEditItem)
  );
  const [itemNote, setItemNote] = useState(() => initialEditItem?.itemNote || "");
  const [quantity, setQuantity] = useState(() => initialEditItem?.quantity || 1);
  const [showValidationError, setShowValidationError] = useState(false);

  // Escape key close + body scroll lock
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  // Expand each chosen occurrence so cartKey & addonsPrice stay exact without changing useCart
  const selectedOptions = useMemo(() => {
    const result = [];
    for (const group of optionGroups) {
      const chosenIds = selections[group.id] || [];
      const optionById = new Map(group.options.map((opt) => [opt.id, opt]));
      for (const id of chosenIds) {
        const opt = optionById.get(id);
        if (opt) {
          result.push({ ...opt, groupName: group.name });
        }
      }
    }
    return result;
  }, [optionGroups, selections]);

  const missingRequiredGroups = useMemo(() => {
    return optionGroups.filter((group) => {
      const min = group.minSelections ?? (group.isRequired ? 1 : 0);
      const count = (selections[group.id] || []).length;
      return count < min;
    });
  }, [optionGroups, selections]);

  const addonsTotalPerUnit = selectedOptions.reduce((sum, opt) => sum + opt.extraPrice, 0);
  const unitPrice = menuItem.price + addonsTotalPerUnit;
  const totalPrice = unitPrice * quantity;

  const handleToggleOption = (group, option) => {
    if (!option.isAvailable) return;

    setSelections((prev) => {
      const current = prev[group.id] || [];

      if (group.selectionType === "single" || group.maxSelections === 1) {
        const min = group.minSelections ?? (group.isRequired ? 1 : 0);
        if (min === 0 && current.includes(option.id)) {
          return { ...prev, [group.id]: [] };
        }
        return { ...prev, [group.id]: [option.id] };
      }

      const exists = current.includes(option.id);
      if (exists) {
        return { ...prev, [group.id]: current.filter((id) => id !== option.id) };
      }

      if (option.isExclusive) {
        return { ...prev, [group.id]: [option.id] };
      }

      const exclusiveIds = new Set(
        group.options.filter((o) => o.isExclusive).map((o) => o.id)
      );
      const cleanedCurrent = current.filter((id) => !exclusiveIds.has(id));

      if (group.maxSelections && cleanedCurrent.length >= group.maxSelections) {
        return prev;
      }

      return { ...prev, [group.id]: [...cleanedCurrent, option.id] };
    });
  };

  const handleAdjustOptionQuantity = (group, option, delta) => {
    if (!option.isAvailable) return;

    setSelections((prev) => {
      const current = prev[group.id] || [];
      if (delta > 0) {
        if (group.maxSelections && current.length >= group.maxSelections) {
          return prev;
        }
        return { ...prev, [group.id]: [...current, option.id] };
      }

      const removeIndex = current.lastIndexOf(option.id);
      if (removeIndex === -1) return prev;
      const next = [...current];
      next.splice(removeIndex, 1);
      return { ...prev, [group.id]: next };
    });
  };

  const handleSubmit = () => {
    if (missingRequiredGroups.length > 0) {
      setShowValidationError(true);
      requestAnimationFrame(() => {
        errorRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
      return;
    }

    onConfirmAdd({
      menuItem,
      selectedOptions,
      itemNote,
      quantity,
      replaceCartKey: initialEditItem?.cartKey || null,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="menu-item-modal-title"
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl md:max-w-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header: Image Left + Name & Price per Set Right */}
        <div className="relative flex items-center gap-4 px-5 pt-6 pb-4 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างเลือกเมนู"
            className="absolute top-3.5 right-3.5 flex h-10 w-10 items-center justify-center rounded-full text-stone-600 transition hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-brand-red"
          >
            <CloseIcon className="h-5 w-5" />
          </button>

          <div className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl border border-rose-100 bg-brand-cream sm:h-28 sm:w-28">
            {menuItem.imageUrl ? (
              <img
                src={menuItem.imageUrl}
                alt={menuItem.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div
                aria-hidden="true"
                className="flex h-full w-full items-center justify-center text-stone-300"
              >
                <MenuFallbackIcon className="h-8 w-8" />
              </div>
            )}
          </div>

          <div className="min-w-0 pr-8">
            <h2
              id="menu-item-modal-title"
              className="text-lg font-bold leading-snug text-stone-900 sm:text-xl"
            >
              {menuItem.name}
            </h2>
            <p className="mt-0.5 line-clamp-2 text-xs text-stone-600 sm:text-sm">
              {menuItem.description}
            </p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold leading-none tabular-nums text-brand-red sm:text-3xl">
                {unitPrice}.-
              </span>
              <span className="text-xs font-medium text-stone-500">ราคาต่อชุด</span>
            </div>
          </div>
        </div>

        {/* Scrollable Option Groups */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 pb-4 sm:px-6">
          {optionGroups.map((group) => {
            const chosenIds = selections[group.id] || [];
            const min = group.minSelections ?? (group.isRequired ? 1 : 0);
            const max = group.maxSelections ?? (group.selectionType === "single" ? 1 : null);
            const isMissing = showValidationError && chosenIds.length < min;
            const groupLabelId = `option-group-${group.id}`;

            const exclusiveSelected = chosenIds.some((id) =>
              group.options.find((o) => o.id === id)?.isExclusive
            );
            const nonExclusiveCount = exclusiveSelected ? 0 : chosenIds.length;
            const reachedMax =
              group.selectionType === "multiple" &&
              max !== null &&
              nonExclusiveCount >= max;

            return (
              <div key={group.id} className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 id={groupLabelId} className="text-sm font-bold text-stone-900">
                    {group.name}{" "}
                    <span className="text-xs font-medium text-stone-600">
                      ({getGroupRuleLabel(group)})
                    </span>
                  </h3>

                  <div className="flex items-center gap-1.5">
                    {group.selectionType === "multiple" && max !== null && (
                      <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-stone-700">
                        {exclusiveSelected
                          ? "ไม่เขย่า"
                          : `เลือกแล้ว ${nonExclusiveCount}/${max}`}
                      </span>
                    )}

                    {group.isRequired && (
                      <span className="rounded-full bg-brand-blush px-2.5 py-0.5 text-[11px] font-bold text-brand-red">
                        บังคับเลือก
                      </span>
                    )}
                  </div>
                </div>

                <div
                  role={group.selectionType === "single" ? "radiogroup" : "group"}
                  aria-labelledby={groupLabelId}
                  className={`grid grid-cols-1 gap-2 rounded-2xl p-1 sm:grid-cols-2 ${
                    isMissing ? "ring-2 ring-rose-500" : ""
                  }`}
                >
                  {group.options.map((opt) => {
                    const optionCount = chosenIds.filter((id) => id === opt.id).length;
                    const checked = optionCount > 0;

                    // Progressive quantity row (e.g. ไข่ข้น): looks like a standard checkbox until checked,
                    // then reveals a subtle compact - 1 + stepper (Grab / LINE MAN style).
                    if (opt.allowQuantity) {
                      if (!checked) {
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            role="checkbox"
                            aria-checked={false}
                            disabled={!opt.isAvailable}
                            onClick={() => handleAdjustOptionQuantity(group, opt, 1)}
                            className={`flex min-h-11 w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm transition focus-visible:outline-2 focus-visible:outline-brand-red ${
                              !opt.isAvailable
                                ? "cursor-not-allowed border-stone-200 bg-stone-100 text-stone-500"
                                : "border-stone-200 bg-white text-stone-800 hover:border-rose-200"
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-stone-400 bg-white" />
                              <span className="font-medium">
                                {opt.name}
                                {!opt.isAvailable && (
                                  <span className="ml-1.5 text-xs text-stone-500">(หมด)</span>
                                )}
                              </span>
                            </div>
                            <span className="ml-2 shrink-0 text-xs font-semibold tabular-nums text-brand-red">
                              +{opt.extraPrice}.-
                              {opt.unitLabel ? `/${opt.unitLabel}` : ""}
                            </span>
                          </button>
                        );
                      }

                      return (
                        <div
                          key={opt.id}
                          className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-rose-300 bg-brand-blush px-3.5 py-2 text-sm text-stone-900 transition"
                        >
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={true}
                            onClick={() =>
                              setSelections((prev) => ({
                                ...prev,
                                [group.id]: (prev[group.id] || []).filter(
                                  (id) => id !== opt.id
                                ),
                              }))
                            }
                            className="flex min-w-0 items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-brand-red"
                          >
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-brand-red bg-brand-red text-white">
                              <CheckIcon className="h-3.5 w-3.5 stroke-[3]" />
                            </span>
                            <span className="truncate font-medium">{opt.name}</span>
                          </button>

                          <div className="flex shrink-0 items-center gap-2">
                            <span className="text-xs font-semibold tabular-nums text-brand-red">
                              +{opt.extraPrice * optionCount}.-
                            </span>

                            <div className="flex items-center rounded-lg border border-rose-200 bg-white">
                              <button
                                type="button"
                                onClick={() => handleAdjustOptionQuantity(group, opt, -1)}
                                aria-label={`ลดจำนวน ${opt.name}`}
                                className="flex h-7 w-7 items-center justify-center text-stone-600 transition hover:text-brand-red"
                              >
                                <MinusIcon className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-5 text-center text-xs font-bold tabular-nums text-stone-900">
                                {optionCount}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleAdjustOptionQuantity(group, opt, 1)}
                                aria-label={`เพิ่มจำนวน ${opt.name}`}
                                className="flex h-7 w-7 items-center justify-center text-stone-600 transition hover:text-brand-red"
                              >
                                <PlusIcon className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    }

                    const lockedByMax = !checked && !opt.isExclusive && reachedMax;
                    const isDisabled = !opt.isAvailable || lockedByMax;

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role={group.selectionType === "single" ? "radio" : "checkbox"}
                        aria-checked={checked}
                        disabled={isDisabled}
                        onClick={() => handleToggleOption(group, opt)}
                        className={`flex min-h-11 w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm transition focus-visible:outline-2 focus-visible:outline-brand-red ${
                          !opt.isAvailable
                            ? "cursor-not-allowed border-stone-200 bg-stone-100 text-stone-500"
                            : lockedByMax
                              ? "cursor-not-allowed border-stone-200 bg-stone-50 text-stone-400 opacity-65"
                              : checked
                                ? "border-rose-300 bg-brand-blush text-stone-900"
                                : "border-stone-200 bg-white text-stone-800 hover:border-rose-200"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          {group.selectionType === "single" ? (
                            <span
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                                checked
                                  ? "border-brand-red bg-white"
                                  : "border-stone-400 bg-white"
                              }`}
                            >
                              {checked && (
                                <span className="h-2.5 w-2.5 rounded-full bg-brand-red" />
                              )}
                            </span>
                          ) : (
                            <span
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                                checked
                                  ? "border-brand-red bg-brand-red text-white"
                                  : "border-stone-400 bg-white"
                              }`}
                            >
                              {checked && <CheckIcon className="h-3.5 w-3.5 stroke-[3]" />}
                            </span>
                          )}

                          <span className="font-medium">
                            {opt.name}
                            {!opt.isAvailable && (
                              <span className="ml-1.5 text-xs text-stone-500">(หมด)</span>
                            )}
                          </span>
                        </div>

                        <span
                          className={`ml-2 shrink-0 text-xs font-semibold tabular-nums ${
                            opt.extraPrice > 0 ? "text-brand-red" : "text-stone-600"
                          }`}
                        >
                          {opt.extraPrice > 0 ? `+${opt.extraPrice}.-` : "ฟรี"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Optional per-item note */}
          <div>
            <label
              htmlFor="item-note"
              className="mb-1.5 block text-xs font-semibold text-stone-700"
            >
              หมายเหตุเพิ่มเติม <span className="font-normal text-stone-500">(ไม่บังคับ)</span>
            </label>
            <input
              id="item-note"
              type="text"
              value={itemNote}
              onChange={(e) => setItemNote(e.target.value)}
              placeholder="เช่น แยกซอส, ทอดกรอบพิเศษ, ไม่เผ็ด"
              className="w-full rounded-xl border border-stone-300 bg-stone-50/70 px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-500 focus:border-brand-red focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-100"
            />
          </div>

          {showValidationError && missingRequiredGroups.length > 0 && (
            <div
              ref={errorRef}
              role="alert"
              className="flex items-center gap-2 rounded-xl bg-brand-blush px-3.5 py-2.5 text-xs font-semibold text-brand-red"
            >
              <AlertCircleIcon className="h-4 w-4 shrink-0" />
              กรุณาเลือกหัวข้อบังคับให้ครบ: {missingRequiredGroups.map((g) => g.name).join(", ")}
            </div>
          )}
        </div>

        {/* Footer: Quantity Stepper + Crimson Pill CTA */}
        <div className="flex flex-col gap-3 border-t border-stone-200 bg-white px-5 pt-3.5 pb-5 sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center justify-between sm:gap-3">
            <span className="text-sm font-semibold text-stone-800 sm:hidden">จำนวน</span>

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="ลดจำนวน"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-stone-300 bg-white text-stone-800 transition hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <MinusIcon className="h-4 w-4" />
              </button>
              <span className="w-7 text-center text-base font-bold tabular-nums text-stone-900">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => q + 1)}
                aria-label="เพิ่มจำนวน"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-red text-white transition hover:bg-brand-red-dark"
              >
                <PlusIcon className="h-4 w-4" />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            className="w-full flex-1 rounded-full bg-brand-red py-3.5 text-sm font-bold tabular-nums text-white shadow-sm transition hover:bg-brand-red-dark active:scale-[0.99]"
          >
            {initialEditItem ? `บันทึกการแก้ไข • ${totalPrice}.-` : `เพิ่มลงตะกร้า • ${totalPrice}.-`}
          </button>
        </div>
      </div>
    </div>
  );
}
