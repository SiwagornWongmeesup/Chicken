"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

const CART_STORAGE_KEY = "luckyahome_cart_v1";

/**
 * Composite cart key:
 * Combines menuItemId + sorted optionIds + trimmed note so identical configurations
 * merge quantity, while any add-on or note difference creates a separate line item.
 */
export function buildCartKey(menuItemId, selectedOptionIds = [], itemNote = "") {
  const sortedIds = [...selectedOptionIds].map(Number).sort((a, b) => a - b);
  return `${menuItemId}::${sortedIds.join(",")}::${itemNote.trim()}`;
}

export function useCart(deliveryFee = 0) {
  const [items, setItems] = useState([]);
  const [hasHydrated, setHasHydrated] = useState(false);

  // Restore saved cart after mount so banking app switches / reloads never lose items
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CART_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setItems(parsed);
        }
      }
    } catch {
      // Ignore malformed storage
    } finally {
      setHasHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hasHydrated) return;
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore quota errors
    }
  }, [items, hasHydrated]);

  const addItem = useCallback(
    ({ menuItem, selectedOptions = [], itemNote = "", quantity = 1, replaceCartKey = null }) => {
      const cleanNote = itemNote.trim();
      const selectedOptionIds = selectedOptions.map((opt) => opt.id);
      const cartKey = buildCartKey(menuItem.id, selectedOptionIds, cleanNote);
      const addonsPrice = selectedOptions.reduce((sum, opt) => sum + opt.extraPrice, 0);
      const unitTotalPrice = menuItem.price + addonsPrice;

      setItems((prev) => {
        const baseList = replaceCartKey
          ? prev.filter((entry) => entry.cartKey !== replaceCartKey)
          : prev;

        const existingIndex = baseList.findIndex((entry) => entry.cartKey === cartKey);
        if (existingIndex !== -1) {
          return baseList.map((entry, idx) =>
            idx === existingIndex
              ? { ...entry, quantity: entry.quantity + quantity }
              : entry
          );
        }

        return [
          ...baseList,
          {
            cartKey,
            menuItemId: menuItem.id,
            name: menuItem.name,
            imageUrl: menuItem.imageUrl,
            basePrice: menuItem.price,
            selectedOptions,
            selectedOptionIds,
            unitTotalPrice,
            itemNote: cleanNote,
            quantity,
          },
        ];
      });
    },
    []
  );

  const updateQuantity = useCallback((cartKey, delta) => {
    setItems((prev) =>
      prev
        .map((entry) =>
          entry.cartKey === cartKey
            ? { ...entry, quantity: entry.quantity + delta }
            : entry
        )
        .filter((entry) => entry.quantity > 0)
    );
  }, []);

  const removeItem = useCallback((cartKey) => {
    setItems((prev) => prev.filter((entry) => entry.cartKey !== cartKey));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const summary = useMemo(() => {
    const totalQuantity = items.reduce((sum, entry) => sum + entry.quantity, 0);
    const subtotal = items.reduce(
      (sum, entry) => sum + entry.unitTotalPrice * entry.quantity,
      0
    );
    const effectiveDeliveryFee = items.length > 0 ? deliveryFee : 0;
    const totalAmount = subtotal + effectiveDeliveryFee;

    return {
      totalQuantity,
      subtotal,
      deliveryFee: effectiveDeliveryFee,
      totalAmount,
    };
  }, [items, deliveryFee]);

  const quantityByMenuItemId = useMemo(() => {
    const map = {};
    for (const entry of items) {
      map[entry.menuItemId] = (map[entry.menuItemId] || 0) + entry.quantity;
    }
    return map;
  }, [items]);

  // Produces ID-only payload so backend recalculates authoritative pricing.
  const toOrderPayloadItems = useCallback(() => {
    return items.map((entry) => ({
      menuItemId: entry.menuItemId,
      selectedOptionIds: entry.selectedOptionIds,
      quantity: entry.quantity,
      itemNote: entry.itemNote,
    }));
  }, [items]);

  return {
    items,
    summary,
    quantityByMenuItemId,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
    toOrderPayloadItems,
  };
}
