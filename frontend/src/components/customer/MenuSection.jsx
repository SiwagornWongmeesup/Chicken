"use client";

import { Plus as PlusIcon, UtensilsCrossed as MenuIcon } from "lucide-react";

export default function MenuSection({
  categories,
  menuItems,
  selectedCategoryId,
  onSelectCategory,
  onSelectMenuItem,
  isShopOpen,
  quantityByMenuItemId = {},
}) {
  const activeCategory = categories.find((cat) => cat.id === selectedCategoryId);
  const sectionTitle = activeCategory ? activeCategory.name : "เมนูทั้งหมด";

  const categoryOrderIndex = new Map(
    categories.map((cat, idx) => [cat.id, idx])
  );

  const filteredItems = (
    selectedCategoryId === "all"
      ? [...menuItems]
      : menuItems.filter((item) => item.categoryId === selectedCategoryId)
  ).sort((a, b) => {
    if (selectedCategoryId === "all") {
      const catDiff =
        (categoryOrderIndex.get(a.categoryId) ?? 9999) -
        (categoryOrderIndex.get(b.categoryId) ?? 9999);
      if (catDiff !== 0) return catDiff;
    }

    const priceDiff = Number(a.price || 0) - Number(b.price || 0);
    if (priceDiff !== 0) return priceDiff;

    return (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.id - b.id;
  });

  return (
    <section className="pt-4 pb-6 lg:pt-0">
      {/* Section Heading */}
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-lg font-bold text-stone-900">
          <MenuIcon className="h-5 w-5 text-brand-red" />
          {sectionTitle}
        </h2>
        <span className="text-sm font-medium tabular-nums text-stone-600">
          {filteredItems.length} รายการ
        </span>
      </div>

      {/* Category Filter Pills — non-sticky so it scrolls naturally without covering dish images */}
      <div className="mb-4">
        <div className="flex flex-nowrap gap-2 overflow-x-auto pb-0.5 lg:flex-wrap lg:overflow-visible">
          <button
            type="button"
            aria-pressed={selectedCategoryId === "all"}
            onClick={() => onSelectCategory("all")}
            className={`min-h-10 shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-brand-red ${
              selectedCategoryId === "all"
                ? "bg-brand-red text-white shadow-xs"
                : "bg-brand-sand text-stone-700 hover:bg-rose-100"
            }`}
          >
            ทั้งหมด
          </button>

          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              aria-pressed={selectedCategoryId === cat.id}
              onClick={() => onSelectCategory(cat.id)}
              className={`min-h-10 shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-brand-red ${
                selectedCategoryId === cat.id
                  ? "bg-brand-red text-white shadow-xs"
                  : "bg-brand-sand text-stone-700 hover:bg-rose-100"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Empty category fallback */}
      {filteredItems.length === 0 ? (
        <div className="rounded-3xl border border-rose-100 bg-white px-6 py-12 text-center shadow-xs">
          <p className="text-sm font-semibold text-stone-700">
            ยังไม่มีรายการอาหารในหมวดนี้
          </p>
          <button
            type="button"
            onClick={() => onSelectCategory("all")}
            className="mt-3 rounded-full bg-brand-red px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-red-dark"
          >
            ดูเมนูทั้งหมด
          </button>
        </div>
      ) : (
        /* 2-Column on Mobile, 3-Column on Tablet/Desktop — semantic <button> cards (no nested buttons) */
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          {filteredItems.map((item) => {
            const disabled = !item.isAvailable || !isShopOpen;
            const inCartQty = quantityByMenuItemId[item.id] || 0;

            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                onClick={() => onSelectMenuItem(item)}
                className={`group flex flex-col overflow-hidden rounded-2xl border bg-white p-2.5 text-left shadow-xs transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-red sm:p-3 ${
                  disabled
                    ? "cursor-not-allowed border-stone-200/80 opacity-65"
                    : "cursor-pointer border-rose-100 hover:-translate-y-0.5 hover:border-rose-300 hover:shadow-md"
                }`}
              >
                {/* Dish Image Container */}
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-brand-cream">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      loading="lazy"
                      className={`h-full w-full object-cover transition duration-300 ${
                        disabled ? "grayscale" : "group-hover:scale-[1.03]"
                      }`}
                    />
                  ) : (
                    <div
                      aria-hidden="true"
                      className="flex h-full w-full items-center justify-center text-stone-300"
                    >
                      <MenuIcon className="h-9 w-9" />
                    </div>
                  )}

                  {item.badge && item.isAvailable && (
                    <span className="absolute top-2 left-2 rounded-full bg-brand-red px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-xs">
                      {item.badge}
                    </span>
                  )}

                  {inCartQty > 0 && item.isAvailable && (
                    <span className="absolute top-2 right-2 rounded-full bg-stone-900/90 px-2 py-0.5 text-[11px] font-bold tabular-nums text-white shadow-xs">
                      ในตะกร้า {inCartQty}
                    </span>
                  )}

                  {!item.isAvailable && (
                    <span className="absolute inset-0 flex items-center justify-center bg-stone-900/55">
                      <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-stone-900">
                        หมดวันนี้
                      </span>
                    </span>
                  )}
                </div>

                {/* Dish Details + Price + Add Visual Affordance */}
                <div className="mt-2.5 flex w-full flex-1 flex-col justify-between px-0.5">
                  <div>
                    <h3 className="line-clamp-2 text-[15px] font-bold leading-snug text-stone-900">
                      {item.name}
                    </h3>
                    <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-stone-600 sm:text-sm">
                      {item.description}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-lg font-bold tabular-nums text-brand-red">
                      {item.price}.-
                    </span>

                    <span
                      aria-hidden="true"
                      className={`flex h-9 w-9 items-center justify-center rounded-full transition ${
                        disabled
                          ? "bg-stone-200 text-stone-500"
                          : "bg-brand-red text-white shadow-xs group-hover:bg-brand-red-dark"
                      }`}
                    >
                      <PlusIcon className="h-4 w-4 stroke-[2.75]" />
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
