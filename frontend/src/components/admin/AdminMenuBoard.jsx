"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle as AlertCircleIcon,
  CheckCircle2 as CheckCircleIcon,
  EyeOff as HiddenIcon,
  FolderKanban as CategoriesIcon,
  Layers as OptionsIcon,
  Loader2 as LoadingSpinnerIcon,
  Pencil as EditIcon,
  Plus as PlusIcon,
  RefreshCw as RefreshIcon,
  Search as SearchIcon,
  Trash2 as DeleteIcon,
  UtensilsCrossed as MenuFallbackIcon,
  X as CloseIcon,
} from "lucide-react";
import {
  deleteAdminMenuItem,
  fetchAdminMenuCatalog,
  getCachedAdminMenuCatalog,
  isAdminMenuCacheFresh,
  toggleAdminMenuItemAvailability,
  updateAdminMenuCacheData,
} from "@/services/adminMenuService";
import AdminMenuCategoryModal from "./AdminMenuCategoryModal";
import AdminMenuItemModal from "./AdminMenuItemModal";
import AdminMenuOptionsModal from "./AdminMenuOptionsModal";

const MOUNT_REVALIDATE_SKIP_MS = 3000;

const EMPTY_CATALOG = {
  summary: {
    totalCategories: 0,
    activeCategories: 0,
    totalItems: 0,
    availableItems: 0,
    unavailableItems: 0,
  },
  categories: [],
  menuItems: [],
};

const AVAILABILITY_FILTERS = [
  { key: "all", label: "ทั้งหมด" },
  { key: "available", label: "พร้อมขาย" },
  { key: "unavailable", label: "หมดชั่วคราว" },
];

function formatPriceTHB(amount) {
  return `฿${Number(amount || 0).toLocaleString("th-TH")}`;
}

function compareMenuItemsByPriceAsc(a, b) {
  const priceDiff = Number(a.price || 0) - Number(b.price || 0);
  if (priceDiff !== 0) return priceDiff;
  return (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.id - b.id;
}

export default function AdminMenuBoard() {
  const initialCache = getCachedAdminMenuCatalog();

  const [catalog, setCatalog] = useState(
    () => initialCache?.data || EMPTY_CATALOG
  );
  const [loading, setLoading] = useState(() => !initialCache);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [feedbackNotice, setFeedbackNotice] = useState("");

  const [selectedCategoryId, setSelectedCategoryId] = useState("all");
  const [availabilityFilter, setAvailabilityFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [togglingItemId, setTogglingItemId] = useState(null);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [itemModalState, setItemModalState] = useState(null); // null | { mode: "create" } | { mode: "edit", item }
  const [optionsModalItemId, setOptionsModalItemId] = useState(null);
  const [deleteModalItem, setDeleteModalItem] = useState(null);
  const [deletingItem, setDeletingItem] = useState(false);
  const [highlightedItemId, setHighlightedItemId] = useState(null);
  const [recentlyCreatedItem, setRecentlyCreatedItem] = useState(null);

  const requestSeqRef = useRef(0);
  const lastScrolledItemIdRef = useRef(null);

  const loadCatalog = useCallback(async ({ silent = false } = {}) => {
    const seq = ++requestSeqRef.current;

    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const data = await fetchAdminMenuCatalog();
      if (seq !== requestSeqRef.current) return;
      setCatalog(data);
      setErrorMessage("");
    } catch (err) {
      if (seq !== requestSeqRef.current) return;
      setErrorMessage(
        err?.message || "ไม่สามารถโหลดข้อมูลเมนูสินค้าได้ กรุณาลองใหม่อีกครั้ง"
      );
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    const cached = getCachedAdminMenuCatalog();
    if (cached) {
      setCatalog(cached.data);
      setLoading(false);
      if (!isAdminMenuCacheFresh(cached, MOUNT_REVALIDATE_SKIP_MS)) {
        loadCatalog({ silent: true });
      }
      return;
    }
    loadCatalog({ silent: false });
  }, [loadCatalog]);

  useEffect(() => {
    if (!feedbackNotice) return undefined;
    const durationMs = recentlyCreatedItem ? 8000 : 4000;
    const timer = setTimeout(() => {
      setFeedbackNotice("");
      setRecentlyCreatedItem(null);
    }, durationMs);
    return () => clearTimeout(timer);
  }, [feedbackNotice, recentlyCreatedItem]);

  useEffect(() => {
    if (!highlightedItemId) return undefined;

    const cardEl = document.getElementById(`admin-menu-card-${highlightedItemId}`);
    if (cardEl && lastScrolledItemIdRef.current !== highlightedItemId) {
      lastScrolledItemIdRef.current = highlightedItemId;
      cardEl.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    const timer = setTimeout(() => {
      setHighlightedItemId(null);
      lastScrolledItemIdRef.current = null;
    }, 3500);
    return () => clearTimeout(timer);
  }, [highlightedItemId, catalog.menuItems]);

  useEffect(() => {
    if (!deleteModalItem) return undefined;
    function handleKeyDown(event) {
      if (event.key === "Escape" && !deletingItem) {
        setDeleteModalItem(null);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [deleteModalItem, deletingItem]);

  const categoryById = useMemo(() => {
    const map = new Map();
    for (const cat of catalog.categories) {
      map.set(cat.id, cat);
    }
    return map;
  }, [catalog.categories]);

  const filteredItems = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();

    return catalog.menuItems
      .filter((item) => {
        if (
          selectedCategoryId !== "all" &&
          String(item.categoryId) !== String(selectedCategoryId)
        ) {
          return false;
        }

        if (availabilityFilter === "available" && !item.isAvailable) {
          return false;
        }
        if (availabilityFilter === "unavailable" && item.isAvailable) {
          return false;
        }

        if (!keyword) return true;

        const catName = categoryById.get(item.categoryId)?.name || "";
        return (
          item.name.toLowerCase().includes(keyword) ||
          (item.description || "").toLowerCase().includes(keyword) ||
          (item.badge || "").toLowerCase().includes(keyword) ||
          catName.toLowerCase().includes(keyword)
        );
      })
      .sort(compareMenuItemsByPriceAsc);
  }, [
    catalog.menuItems,
    selectedCategoryId,
    availabilityFilter,
    searchQuery,
    categoryById,
  ]);

  const groupedCategorySections = useMemo(() => {
    if (selectedCategoryId !== "all") return [];

    const itemsByCategoryId = new Map();
    for (const item of filteredItems) {
      if (!itemsByCategoryId.has(item.categoryId)) {
        itemsByCategoryId.set(item.categoryId, []);
      }
      itemsByCategoryId.get(item.categoryId).push(item);
    }

    const sections = [];
    for (const cat of catalog.categories) {
      const items = itemsByCategoryId.get(cat.id);
      if (items && items.length > 0) {
        sections.push({
          id: String(cat.id),
          name: cat.name,
          isActive: cat.isActive,
          items,
        });
        itemsByCategoryId.delete(cat.id);
      }
    }

    for (const [catId, items] of itemsByCategoryId.entries()) {
      sections.push({
        id: `other-${catId}`,
        name: "หมวดหมู่อื่นๆ",
        isActive: true,
        items,
      });
    }

    return sections;
  }, [selectedCategoryId, filteredItems, catalog.categories]);

  const optionsModalItem = useMemo(() => {
    if (!optionsModalItemId) return null;
    return (
      catalog.menuItems.find((item) => item.id === optionsModalItemId) || null
    );
  }, [catalog.menuItems, optionsModalItemId]);

  async function handleCatalogChanged(noticeMessage, meta = null) {
    const createdItem = meta?.createdItem || null;

    if (createdItem) {
      if (searchQuery.trim() !== "") {
        setSearchQuery("");
      }
      if (
        (availabilityFilter === "available" && !createdItem.isAvailable) ||
        (availabilityFilter === "unavailable" && createdItem.isAvailable)
      ) {
        setAvailabilityFilter("all");
      }
      if (
        selectedCategoryId !== "all" &&
        String(selectedCategoryId) !== String(createdItem.categoryId)
      ) {
        setSelectedCategoryId(String(createdItem.categoryId));
      }
      setRecentlyCreatedItem({ id: createdItem.id, name: createdItem.name });
      lastScrolledItemIdRef.current = null;
      setHighlightedItemId(createdItem.id);
    } else {
      setRecentlyCreatedItem(null);
    }

    if (noticeMessage) {
      setFeedbackNotice(noticeMessage);
    }
    await loadCatalog({ silent: true });
  }

  async function handleToggleItemAvailability(item) {
    if (togglingItemId !== null) return;

    const nextAvailable = !item.isAvailable;
    const previousCatalog = catalog;

    const nextMenuItems = catalog.menuItems.map((entry) =>
      entry.id === item.id ? { ...entry, isAvailable: nextAvailable } : entry
    );
    const availableCount = nextMenuItems.filter((i) => i.isAvailable).length;
    const optimisticCatalog = {
      ...catalog,
      summary: {
        ...catalog.summary,
        availableItems: availableCount,
        unavailableItems: nextMenuItems.length - availableCount,
      },
      menuItems: nextMenuItems,
    };

    setTogglingItemId(item.id);
    setErrorMessage("");
    setCatalog(optimisticCatalog);
    updateAdminMenuCacheData(optimisticCatalog);

    try {
      await toggleAdminMenuItemAvailability(item.id, nextAvailable);
      setFeedbackNotice(
        nextAvailable
          ? `เปิดขาย "${item.name}" หน้าร้านแล้ว`
          : `ปิด "${item.name}" เป็นหมดชั่วคราวแล้ว`
      );
    } catch (err) {
      setCatalog(previousCatalog);
      updateAdminMenuCacheData(previousCatalog);
      setErrorMessage(
        err?.message || "ไม่สามารถเปลี่ยนสถานะเมนูได้ กรุณาลองใหม่อีกครั้ง"
      );
    } finally {
      setTogglingItemId(null);
    }
  }

  async function handleConfirmDeleteItem() {
    if (!deleteModalItem || deletingItem) return;

    setDeletingItem(true);
    setErrorMessage("");
    try {
      await deleteAdminMenuItem(deleteModalItem.id);
      const deletedName = deleteModalItem.name;
      setDeleteModalItem(null);
      await handleCatalogChanged(`ลบเมนู "${deletedName}" เรียบร้อยแล้ว`);
    } catch (err) {
      setErrorMessage(err?.message || "ไม่สามารถลบเมนูอาหารได้");
      setDeleteModalItem(null);
    } finally {
      setDeletingItem(false);
    }
  }

  const defaultCreateCategoryId =
    selectedCategoryId !== "all"
      ? Number(selectedCategoryId)
      : catalog.categories[0]?.id || "";

  function renderMenuItemCard(item) {
    const category = categoryById.get(item.categoryId);
    const totalOptions = item.optionGroups.reduce(
      (sum, g) => sum + g.options.length,
      0
    );
    const unavailableOptionsCount = item.optionGroups.reduce(
      (sum, g) => sum + g.options.filter((o) => !o.isAvailable).length,
      0
    );
    const isToggling = togglingItemId === item.id;
    const isHighlighted = highlightedItemId === item.id;

    return (
      <article
        key={item.id}
        id={`admin-menu-card-${item.id}`}
        className={`flex flex-col justify-between divide-y divide-brand-sand rounded-2xl border bg-white shadow-xs transition duration-300 ${
          isHighlighted
            ? "border-brand-red ring-2 ring-brand-red/35 ring-offset-2"
            : item.isAvailable
              ? "border-brand-sand"
              : "border-stone-200 bg-stone-50/70"
        }`}
      >
        {/* Top item details */}
        <div className="flex gap-4 p-4 sm:p-5">
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-brand-sand bg-brand-cream sm:h-24 sm:w-24">
            {item.imageUrl ? (
              <img
                src={item.imageUrl}
                alt={item.name}
                className={`h-full w-full object-cover transition ${
                  item.isAvailable ? "" : "grayscale opacity-60"
                }`}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-stone-400">
                <MenuFallbackIcon className="h-7 w-7" />
              </div>
            )}
            {!item.isAvailable && (
              <span className="absolute inset-x-1 bottom-1 rounded-lg bg-stone-900/80 py-0.5 text-center text-[10px] font-semibold text-white">
                หมดชั่วคราว
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-medium text-stone-500">
                    {category?.name || "ไม่มีหมวดหมู่"}
                  </span>
                  {item.badge && (
                    <span className="rounded-full bg-brand-blush px-2 py-0.5 text-[11px] font-semibold text-brand-red">
                      {item.badge}
                    </span>
                  )}
                </div>
                <h3
                  className={`mt-0.5 text-base font-bold leading-snug sm:text-lg ${
                    item.isAvailable ? "text-stone-900" : "text-stone-500"
                  }`}
                >
                  {item.name}
                </h3>
              </div>

              {/* 1-click Availability switch */}
              <button
                type="button"
                role="switch"
                aria-checked={item.isAvailable}
                aria-label={`สลับสถานะพร้อมขายของ ${item.name}`}
                disabled={isToggling}
                onClick={() => handleToggleItemAvailability(item)}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/40 disabled:opacity-60 ${
                  item.isAvailable
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                    : "border-stone-200 bg-stone-100 text-stone-600 hover:bg-stone-200"
                }`}
              >
                <span
                  className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                    item.isAvailable ? "bg-emerald-500" : "bg-stone-400"
                  }`}
                >
                  <span
                    className={`inline-block h-3 w-3 transform rounded-full bg-white shadow-xs transition-transform ${
                      item.isAvailable ? "translate-x-3.5" : "translate-x-0.5"
                    }`}
                  />
                </span>
                <span>{item.isAvailable ? "พร้อมขาย" : "หมด"}</span>
              </button>
            </div>

            {item.description && (
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-stone-500 sm:text-sm">
                {item.description}
              </p>
            )}

            <div className="mt-2.5 flex items-baseline gap-2">
              <p className="text-lg font-bold text-stone-900 tabular-nums">
                {formatPriceTHB(item.price)}
              </p>
            </div>
          </div>
        </div>

        {/* Bottom actions strip */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 bg-brand-cream/40 px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600 tabular-nums">
            <span className="font-medium">
              Add-ons: {item.optionGroups.length} กลุ่ม ({totalOptions} ตัวเลือก)
            </span>
            {unavailableOptionsCount > 0 && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                หมด {unavailableOptionsCount} ตัวเลือก
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setOptionsModalItemId(item.id)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-brand-sand bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:border-brand-red/40 hover:bg-brand-blush/50 hover:text-brand-red"
            >
              <OptionsIcon className="h-3.5 w-3.5" />
              <span>Add-ons</span>
            </button>

            <button
              type="button"
              onClick={() => setItemModalState({ mode: "edit", item })}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-50"
            >
              <EditIcon className="h-3.5 w-3.5" />
              <span>แก้ไข</span>
            </button>

            <button
              type="button"
              onClick={() => setDeleteModalItem(item)}
              aria-label={`ลบเมนู ${item.name}`}
              className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-stone-200 bg-white p-1.5 text-stone-500 transition hover:border-rose-200 hover:bg-brand-blush hover:text-brand-red"
            >
              <DeleteIcon className="h-4 w-4" />
            </button>
          </div>
        </div>
      </article>
    );
  }

  return (
    <section className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl">
            เมนูสินค้าและตัวเลือกเสริม
          </h1>
          <p className="mt-1.5 text-base text-stone-600">
            จัดการหมวดหมู่ รายการอาหาร รูปภาพ Add-ons และเปิด-ปิดของหมดหน้าร้านได้ทันที
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => loadCatalog({ silent: true })}
            disabled={refreshing || loading}
            className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-brand-sand bg-white px-3.5 py-2.5 text-sm font-semibold text-stone-700 shadow-xs transition hover:border-brand-red/40 hover:bg-brand-blush/50 hover:text-brand-red disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshIcon
              className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
            />
            <span>รีเฟรช</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCategoryModal(true)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-brand-sand bg-white px-4 py-2.5 text-sm font-semibold text-stone-800 shadow-xs transition hover:border-brand-red/40 hover:bg-brand-cream"
          >
            <CategoriesIcon className="h-4 w-4 text-brand-red" />
            <span>จัดการหมวดหมู่</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (catalog.categories.length === 0) {
                setErrorMessage("กรุณาสร้างหมวดหมู่เมนูอย่างน้อย 1 หมวดก่อนเพิ่มรายการอาหาร");
                setShowCategoryModal(true);
                return;
              }
              setItemModalState({ mode: "create" });
            }}
            className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-brand-red px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-red-dark"
          >
            <PlusIcon className="h-4 w-4" />
            <span>เพิ่มเมนูใหม่</span>
          </button>
        </div>
      </div>

      {/* Category filter strip (in-memory filter, 0 extra API calls) */}
      <div
        role="tablist"
        aria-label="กรองตามหมวดหมู่เมนู"
        className="rounded-2xl border border-brand-sand bg-white p-1.5 shadow-xs"
      >
        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategoryId === "all"}
            onClick={() => setSelectedCategoryId("all")}
            className={`flex min-w-32 flex-1 cursor-pointer flex-col justify-between rounded-xl px-4 py-2.5 text-left transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/40 ${
              selectedCategoryId === "all"
                ? "bg-brand-red text-white shadow-xs"
                : "bg-transparent text-stone-600 hover:bg-brand-cream hover:text-stone-900"
            }`}
          >
            <span className="text-xs font-medium sm:text-[13px]">ทั้งหมด</span>
            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <span
                className={`text-2xl font-semibold leading-none tabular-nums ${
                  selectedCategoryId === "all" ? "text-white" : "text-stone-900"
                }`}
              >
                {catalog.summary.totalItems}
              </span>
              {catalog.summary.unavailableItems > 0 && (
                <span
                  className={`text-[11px] font-medium tabular-nums ${
                    selectedCategoryId === "all"
                      ? "text-rose-100"
                      : "text-brand-red"
                  }`}
                >
                  หมด {catalog.summary.unavailableItems}
                </span>
              )}
            </div>
          </button>

          {catalog.categories.map((cat) => {
            const isSelected = String(selectedCategoryId) === String(cat.id);
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedCategoryId(String(cat.id))}
                className={`flex min-w-32 flex-1 cursor-pointer flex-col justify-between rounded-xl px-4 py-2.5 text-left transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-red/40 ${
                  isSelected
                    ? "bg-brand-red text-white shadow-xs"
                    : "bg-transparent text-stone-600 hover:bg-brand-cream hover:text-stone-900"
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="truncate text-xs font-medium sm:text-[13px]">
                    {cat.name}
                  </span>
                  {!cat.isActive && (
                    <HiddenIcon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isSelected ? "text-rose-100" : "text-amber-600"
                      }`}
                    />
                  )}
                </div>
                <div className="mt-1.5 flex items-baseline justify-between gap-1">
                  <span
                    className={`text-2xl font-semibold leading-none tabular-nums ${
                      isSelected
                        ? "text-white"
                        : cat.itemCount > 0
                          ? "text-stone-900"
                          : "text-stone-400"
                    }`}
                  >
                    {cat.itemCount}
                  </span>
                  {!cat.isActive && (
                    <span
                      className={`text-[11px] font-medium ${
                        isSelected ? "text-rose-100" : "text-amber-700"
                      }`}
                    >
                      ซ่อนอยู่
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Search & Availability toolbar */}
      <div className="rounded-2xl border border-brand-sand bg-white p-3 shadow-xs sm:p-3.5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          {/* Availability segmented buttons */}
          <div className="inline-flex rounded-xl bg-brand-cream p-1">
            {AVAILABILITY_FILTERS.map((opt) => {
              const active = availabilityFilter === opt.key;
              const badgeCount =
                opt.key === "available"
                  ? catalog.summary.availableItems
                  : opt.key === "unavailable"
                    ? catalog.summary.unavailableItems
                    : catalog.summary.totalItems;

              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setAvailabilityFilter(opt.key)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                    active
                      ? "bg-white text-stone-900 shadow-xs"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  <span>{opt.label}</span>
                  <span
                    className={`text-xs tabular-nums ${
                      active ? "text-brand-red" : "text-stone-400"
                    }`}
                  >
                    {badgeCount}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Live in-memory search */}
          <div className="relative flex-1 md:max-w-md">
            <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อเมนู คำอธิบาย หรือป้ายกำกับ..."
              className="w-full rounded-2xl border border-stone-200 bg-brand-cream/40 py-2.5 pl-10 pr-10 text-sm text-stone-800 outline-none transition placeholder:text-stone-400 focus:border-brand-red focus:bg-white"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="ล้างคำค้นหา"
                className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Feedback & Error alerts */}
      {feedbackNotice && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
        >
          <div className="flex items-center gap-3">
            <CheckCircleIcon className="h-5 w-5 shrink-0 text-emerald-600" />
            <span>{feedbackNotice}</span>
          </div>

          {recentlyCreatedItem && (
            <button
              type="button"
              onClick={() => {
                setOptionsModalItemId(recentlyCreatedItem.id);
                setRecentlyCreatedItem(null);
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-brand-red px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-brand-red-dark"
            >
              <OptionsIcon className="h-3.5 w-3.5" />
              <span>ตั้งค่า Add-ons ต่อเลย</span>
            </button>
          )}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-brand-blush px-4 py-3 text-sm font-medium text-brand-red"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircleIcon className="h-5 w-5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => loadCatalog({ silent: false })}
            className="cursor-pointer rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-brand-red shadow-xs hover:bg-rose-50"
          >
            ลองใหม่
          </button>
        </div>
      )}

      {/* Menu Items Grid */}
      {loading ? (
        <div
          aria-busy="true"
          aria-label="กำลังโหลดข้อมูลเมนูสินค้า"
          className="grid grid-cols-1 gap-4 xl:grid-cols-2"
        >
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="animate-pulse divide-y divide-brand-sand rounded-2xl border border-brand-sand bg-white"
            >
              <div className="flex gap-4 p-4 sm:p-5">
                <div className="h-20 w-20 shrink-0 rounded-2xl bg-stone-200" />
                <div className="flex-1 space-y-2.5">
                  <div className="h-4 w-44 rounded bg-stone-200" />
                  <div className="h-3.5 w-3/4 rounded bg-stone-100" />
                  <div className="h-5 w-16 rounded bg-stone-200" />
                </div>
              </div>
              <div className="flex items-center justify-between px-4 py-3 sm:px-5">
                <div className="h-4 w-32 rounded bg-stone-100" />
                <div className="h-8 w-36 rounded-xl bg-stone-100" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-white/80 px-6 py-14 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-cream text-stone-500">
            <MenuFallbackIcon className="h-6 w-6" />
          </div>
          <h2 className="mt-3.5 text-base font-semibold text-stone-900">
            ไม่พบรายการอาหารในเงื่อนไขนี้
          </h2>
          <p className="mt-1 max-w-md text-sm text-stone-500">
            {searchQuery
              ? `ไม่พบเมนูที่ตรงกับ "${searchQuery}" ลองล้างคำค้นหาหรือสลับหมวดหมู่ดูอีกครั้ง`
              : "ยังไม่มีเมนูในหมวดหมู่นี้ กดปุ่ม \"เพิ่มเมนูใหม่\" ด้านบนเพื่อเริ่มต้น"}
          </p>
        </div>
      ) : selectedCategoryId === "all" ? (
        <div className="space-y-8">
          {groupedCategorySections.map((section) => (
            <div key={section.id} className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-sand pb-2.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-xl font-bold text-stone-900">
                    {section.name}
                  </h2>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-stone-600 ring-1 ring-brand-sand tabular-nums">
                    {section.items.length} เมนู
                  </span>
                  {!section.isActive && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                      <HiddenIcon className="h-3.5 w-3.5" />
                      <span>ซ่อนอยู่</span>
                    </span>
                  )}
                </div>
                <span className="text-xs font-medium text-stone-500">
                  เรียงราคา น้อย → มาก
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                {section.items.map(renderMenuItemCard)}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {filteredItems.map(renderMenuItemCard)}
        </div>
      )}

      {/* Modals */}
      {showCategoryModal && (
        <AdminMenuCategoryModal
          categories={catalog.categories}
          onClose={() => setShowCategoryModal(false)}
          onCatalogChanged={handleCatalogChanged}
        />
      )}

      {itemModalState && (
        <AdminMenuItemModal
          item={itemModalState.mode === "edit" ? itemModalState.item : null}
          categories={catalog.categories}
          defaultCategoryId={defaultCreateCategoryId}
          onClose={() => setItemModalState(null)}
          onSaved={handleCatalogChanged}
        />
      )}

      {optionsModalItem && (
        <AdminMenuOptionsModal
          item={optionsModalItem}
          allMenuItems={catalog.menuItems}
          onClose={() => setOptionsModalItemId(null)}
          onCatalogChanged={handleCatalogChanged}
        />
      )}

      {deleteModalItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-menu-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4 backdrop-blur-[2px]"
          onClick={(event) => {
            if (event.target === event.currentTarget && !deletingItem) {
              setDeleteModalItem(null);
            }
          }}
        >
          <div className="w-full max-w-md rounded-3xl border border-brand-sand bg-white p-6 shadow-2xl">
            <h2
              id="delete-menu-modal-title"
              className="text-lg font-bold text-stone-900"
            >
              ยืนยันการลบเมนูอาหาร
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              ต้องการลบเมนู{" "}
              <span className="font-semibold text-stone-900">
                "{deleteModalItem.name}"
              </span>{" "}
              พร้อมตัวเลือกเสริมทั้งหมดของเมนูนี้ใช่หรือไม่?
              (ประวัติออเดอร์และยอดขายเก่าจะยังคงอยู่เหมือนเดิม)
            </p>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteModalItem(null)}
                disabled={deletingItem}
                className="cursor-pointer rounded-2xl border border-stone-200 px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteItem}
                disabled={deletingItem}
                className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-brand-red px-4 py-2 text-sm font-semibold text-white hover:bg-brand-red-dark disabled:opacity-60"
              >
                {deletingItem && (
                  <LoadingSpinnerIcon className="h-4 w-4 animate-spin" />
                )}
                <span>ลบเมนูนี้</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
