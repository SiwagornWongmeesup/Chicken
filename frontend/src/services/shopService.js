import { apiRequest, resolveAssetUrl } from "./apiClient";

export const ORDER_STATUS_META = {
  pending: {
    label: "รอตรวจสลิป",
    shortLabel: "รอตรวจสลิป",
    heroTitle: "ส่งออเดอร์เรียบร้อย รอตรวจสลิป",
    heroSubtitle: "ร้านได้รับสลิปและแจ้งเตือนแล้ว จะเริ่มทำทันทีหลังตรวจยอดโอน",
    badgeClass: "bg-amber-100 text-amber-900 ring-1 ring-amber-300",
  },
  preparing: {
    label: "กำลังทำออเดอร์",
    shortLabel: "กำลังทำ",
    heroTitle: "ยืนยันสลิปแล้ว กำลังทอดให้ร้อนๆ",
    heroSubtitle: "แม่ค้ากำลังจัดเตรียมอาหารตามคิวของคุณ",
    badgeClass: "bg-orange-100 text-orange-900 ring-1 ring-orange-300",
  },
  ready: {
    label: "ทำเสร็จ / รอจัดส่ง",
    shortLabel: "ทำเสร็จแล้ว",
    heroTitle: "ทำอาหารเสร็จเรียบร้อย",
    heroSubtitle: "แพ็กพร้อมแล้ว กำลังเตรียมส่งมอบให้คนส่ง",
    badgeClass: "bg-sky-100 text-sky-900 ring-1 ring-sky-300",
  },
  delivering: {
    label: "กำลังจัดส่ง",
    shortLabel: "กำลังจัดส่ง",
    heroTitle: "กำลังนำส่งถึงหน้าบ้าน/หอพัก",
    heroSubtitle: "รอรับสายจากคนส่งได้เลยครับ",
    badgeClass: "bg-emerald-100 text-emerald-900 ring-1 ring-emerald-300",
  },
  completed: {
    label: "จัดส่งสำเร็จ",
    shortLabel: "จัดส่งสำเร็จ",
    heroTitle: "จัดส่งสำเร็จแล้ว!",
    heroSubtitle: "ขอบคุณที่อุดหนุน Luckyahome นะคะ",
    badgeClass: "bg-emerald-700 text-white",
  },
  cancelled: {
    label: "ยกเลิกออเดอร์",
    shortLabel: "ยกเลิก",
    heroTitle: "ออเดอร์นี้ถูกยกเลิก",
    heroSubtitle: "หากโอนเงินแล้ว กรุณาทัก LINE ร้านพร้อมเลขคิวเพื่อตรวจสอบหรือคืนเงิน",
    badgeClass: "bg-brand-blush text-brand-red ring-1 ring-rose-300",
  },
};

export const DEFAULT_SHOP_SETTINGS = {
  shopName: "Luckyahome",
  tagline: "ข้าวไก่กรอบ & ของทอดทำสดใหม่",
  heroTitle: "ของอร่อยพร้อมเสิร์ฟ ทอดสดใหม่ตามคิว",
  isOpen: true,
  bankName: "",
  bankShortCode: "",
  bankAccountNumber: "",
  bankAccountName: "",
  transferNote:
    "โอนยอดตามจริงและแนบสลิปให้ชัดเจน เพื่อให้ร้านตรวจและเริ่มทำคิวให้ทันที",
  lineOaUrl: "https://line.me/R/ti/p/@luckyahome",
  deliveryFee: 0,
};

export const DELIVERY_ZONES = [
  {
    id: "nearby",
    label: "ซอยมัณฑนา / ซอยเปรมฤทัย",
    description: "ส่งฟรีในพื้นที่ใกล้เคียง",
    fee: 0,
  },
  {
    id: "kittinakorn",
    label: "โซนกิตตินคร",
    description: "มีค่าจัดส่งเพิ่มเติม",
    fee: 20,
  },
];

export function getDeliveryZoneById(zoneId, zones = DELIVERY_ZONES) {
  const list = Array.isArray(zones) && zones.length > 0 ? zones : DELIVERY_ZONES;
  return list.find((zone) => zone.id === zoneId) || list[0];
}

export function calculateDeliveryFee(zoneId, zones = DELIVERY_ZONES) {
  return Number(getDeliveryZoneById(zoneId, zones)?.fee) || 0;
}

export async function fetchShopOverview() {
  const data = await apiRequest("/api/shop");
  const shop = {
    ...DEFAULT_SHOP_SETTINGS,
    ...(data.shop || {}),
    transferNote: data.shop?.transferNote || DEFAULT_SHOP_SETTINGS.transferNote,
    lineOaUrl: data.shop?.lineOaUrl || DEFAULT_SHOP_SETTINGS.lineOaUrl,
  };

  const deliveryZones =
    Array.isArray(data.deliveryZones) && data.deliveryZones.length > 0
      ? data.deliveryZones
      : DELIVERY_ZONES;

  return {
    shop,
    activeQueueCount: Math.max(0, Number(data.activeQueueCount) || 0),
    orderDate: data.orderDate || "",
    deliveryZones,
  };
}

export async function fetchMenuCatalog() {
  const data = await apiRequest("/api/menu");
  const categories = Array.isArray(data.categories) ? data.categories : [];
  const menuItems = Array.isArray(data.menuItems)
    ? data.menuItems.map((item) => ({
        ...item,
        imageUrl: resolveAssetUrl(item.imageUrl),
      }))
    : [];

  return {
    categories,
    menuItems,
  };
}

/**
 * Pure domain mapping for storefront open/closed display.
 */
export function getShopOpenStatus(isOpen) {
  if (isOpen) {
    return {
      isOpen: true,
      headline: "ร้านเปิดรับออเดอร์แล้ว",
      shortLabel: "เปิดรับออเดอร์",
      detail: "สั่งอาหารและแนบสลิปได้ทันที",
    };
  }

  return {
    isOpen: false,
    headline: "ขณะนี้ร้านปิดรับออเดอร์ชั่วคราว",
    shortLabel: "ปิดรับออเดอร์ชั่วคราว",
    detail: "สามารถดูเมนูไว้ก่อนหรือสอบถามรอบเปิดทาง LINE ได้ครับ",
  };
}

/**
 * Pure domain mapping for live queue wording based on shop state & queue count.
 */
export function getQueueStatusInfo(activeQueueCount, isOpen) {
  const count = Math.max(0, Number(activeQueueCount) || 0);

  if (!isOpen) {
    return {
      count,
      state: "closed",
      label: "ยังไม่เปิดรับคิวในขณะนี้",
    };
  }

  if (count === 0) {
    return {
      count: 0,
      state: "idle",
      label: "ไม่มีคิวรอ · พร้อมทอดทันที",
    };
  }

  return {
    count,
    state: "busy",
    label: `รออีก ${count} คิว`,
  };
}

/**
 * Formats selected options (from cart or order snapshot) into clean Thai text,
 * collapsing repeated option IDs (e.g. ไข่ข้น x2) cleanly.
 */
export function formatSelectedOptionsSummary(options = []) {
  if (!Array.isArray(options) || options.length === 0) return "";

  const grouped = [];
  const byKey = new Map();

  for (const opt of options) {
    const key = opt.optionId ?? opt.id ?? opt.name;
    const qty = Number(opt.quantity) || 1;
    const existing = byKey.get(key);

    if (existing) {
      existing.quantity += qty;
    } else {
      const record = {
        name: opt.name,
        extraPrice: Number(opt.extraPrice) || 0,
        quantity: qty,
      };
      byKey.set(key, record);
      grouped.push(record);
    }
  }

  return grouped
    .map((entry) => {
      const totalExtra = entry.extraPrice * entry.quantity;
      const qtyPart = entry.quantity > 1 ? ` x${entry.quantity}` : "";
      const pricePart = totalExtra > 0 ? ` (+${totalExtra}.-)` : "";
      return `${entry.name}${qtyPart}${pricePart}`;
    })
    .join(" • ");
}
