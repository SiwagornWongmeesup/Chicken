// Shop settings, real Luckyahome menu (3 categories, 22 dishes), and Add-on option rules.
// Pure domain data only (no UI classes or emojis).
// When Express backend is ready, replace these getters with fetch() calls to /api/shop and /api/menu.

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

const MOCK_SHOP_SETTINGS = {
  shopName: "Luckyahome",
  tagline: "ข้าวไก่กรอบ & ของทอดทำสดใหม่",
  heroTitle: "ของอร่อยพร้อมเสิร์ฟ ทอดสดใหม่ตามคิว",
  heroImageUrl: "/images/menu/hero-combo.svg",
  isOpen: true,
  bankName: "ธนาคารไทยพาณิชย์",
  bankShortCode: "SCB",
  bankAccountNumber: "123-4567890",
  bankAccountName: "น.ส. พจินท์ คงไชย",
  transferNote: "โอนยอดตามจริงและแนบสลิปให้ชัดเจน เพื่อให้ร้านตรวจและเริ่มทำคิวให้ทันที",
  lineOaUrl: "https://line.me/R/ti/p/@luckyahome",
  deliveryFee: 0,
};

const MOCK_CATEGORIES = [
  { id: 1, name: "ของทอด", sortOrder: 1 },
  { id: 2, name: "ชุดของทอด", sortOrder: 2 },
  { id: 3, name: "เมนูข้าวไก่กรอบ", sortOrder: 3 },
];

// Master flavor & topping catalogs
const POWDER_FLAVORS = [
  "บาบีคิว",
  "ต้มยำ",
  "ฮอตสไปซี่",
  "ปาปริก้า",
  "ลาบ",
  "วิ้งค์แซ่บ",
  "หม่าล่า",
  "ชีส",
  "โนริสาหร่าย",
];

const SAUCE_FLAVORS = [
  "เทอริยากิ",
  "เกาหลี",
  "กระเทียม",
  "ทงคัตสึ",
  "มะเขือเทศ",
  "หม่าล่า",
  "ชีสดิป",
  "บาบีคิว",
  "ซาวครีม",
  "มายองเนส",
];

const UNIVERSAL_TOPPINGS = [
  { name: "ข้าว", extraPrice: 5 },
  { name: "ซอส", extraPrice: 10 },
  { name: "ไข่ข้น", extraPrice: 10, allowQuantity: true, unitLabel: "ฟอง" },
  { name: "ปูอัด", extraPrice: 20 },
  { name: "เบค่อน", extraPrice: 20 },
  { name: "ชีสยืด", extraPrice: 20 },
  { name: "ไข่กุ้ง", extraPrice: 20 },
  { name: "ไก่กรอบ", extraPrice: 25 },
];

/**
 * Generates deterministic, unique group & option IDs per menu item
 * so cart keys and server-side price resolution stay exact.
 */
function buildOptionGroupsForMenu(menuId, config) {
  const groups = [];
  const baseId = menuId * 1000;

  // 1. Fries cut style — ALWAYS first for any dish containing French fries
  if (config.hasFries) {
    groups.push({
      id: menuId * 10 + 1,
      name: "เลือกแบบเฟรนช์ฟรายส์",
      isRequired: true,
      selectionType: "single",
      minSelections: 1,
      maxSelections: 1,
      options: [
        { id: baseId + 1, name: "ปกติ", extraPrice: 0, isAvailable: true },
        { id: baseId + 2, name: "คิวบ์ (เต๋า)", extraPrice: 0, isAvailable: true },
      ],
    });
  }

  // 2. Seasoning powder (1-2 flavors; fried items include exclusive "ไม่เขย่า")
  if (config.hasPowder) {
    const powderOptions = [];
    if (config.allowNoPowder) {
      powderOptions.push({
        id: baseId + 10,
        name: "ไม่เขย่า",
        extraPrice: 0,
        isAvailable: true,
        isExclusive: true,
      });
    }
    POWDER_FLAVORS.forEach((flavor, idx) => {
      powderOptions.push({
        id: baseId + 11 + idx,
        name: flavor,
        extraPrice: 0,
        isAvailable: true,
      });
    });

    groups.push({
      id: menuId * 10 + 2,
      name: "เลือกผงเขย่า",
      isRequired: true,
      selectionType: "multiple",
      minSelections: 1,
      maxSelections: 2,
      options: powderOptions,
    });
  }

  // 3. Free sauce selection (for "ราดซอสเยิ้ม", "ไก่ป๊อปราดซอส", and rice with 1 or 2 sauces)
  if (config.freeSauceMax && config.freeSauceMax > 0) {
    const isSingle = config.freeSauceMax === 1;
    groups.push({
      id: menuId * 10 + 3,
      name: isSingle ? "เลือกซอสราดฟรี" : "เลือกซอสราดฟรี (1–2 ซอส)",
      isRequired: true,
      selectionType: isSingle ? "single" : "multiple",
      minSelections: 1,
      maxSelections: config.freeSauceMax,
      options: SAUCE_FLAVORS.map((sauce, idx) => ({
        id: baseId + 30 + idx,
        name: sauce,
        extraPrice: 0,
        isAvailable: true,
      })),
    });
  }

  // 4. Extra sauce cups (+10฿ each) — ONLY for fried items & fried combos (not rice dishes)
  if (config.allowExtraSauce) {
    groups.push({
      id: menuId * 10 + 4,
      name: "ซื้อซอสเพิ่ม (กระปุกละ 10฿)",
      isRequired: false,
      selectionType: "multiple",
      minSelections: 0,
      maxSelections: null,
      options: SAUCE_FLAVORS.map((sauce, idx) => ({
        id: baseId + 50 + idx,
        name: sauce,
        extraPrice: 10,
        allowQuantity: true,
        isAvailable: true,
      })),
    });
  }

  // 5. Universal toppings — available on every dish, all support progressive +/- quantity
  groups.push({
    id: menuId * 10 + 5,
    name: "เพิ่มท็อปปิ้ง",
    isRequired: false,
    selectionType: "multiple",
    minSelections: 0,
    maxSelections: null,
    options: UNIVERSAL_TOPPINGS.map((topping, idx) => ({
      id: baseId + 70 + idx,
      name: topping.name,
      extraPrice: topping.extraPrice,
      allowQuantity: true,
      unitLabel: topping.unitLabel || null,
      isAvailable: true,
    })),
  });

  return groups;
}

const RAW_MENU_DEFINITIONS = [
  // ===== หมวด 1: ของทอด (11 เมนู) =====
  {
    id: 1,
    categoryId: 1,
    name: "เฟรนช์ฟรายส์",
    description: "เฟรนช์ฟรายส์ทอดกรอบใหม่ทุกออเดอร์ เลือกแบบปกติหรือคิวบ์(เต๋า) และผงเขย่าได้",
    price: 49,
    badge: null,
    imageUrl: "/images/menu/fries.svg",
    isAvailable: true,
    optionsConfig: { hasFries: true, hasPowder: true, allowNoPowder: true },
  },
  {
    id: 2,
    categoryId: 1,
    name: "เฟรนช์ฟรายส์ราดซอสเยิ้ม",
    description: "เฟรนช์ฟรายส์ทอดกรอบราดซอสเยิ้มฉ่ำๆ เลือกซอสฟรีได้ 1–2 ซอส",
    price: 59,
    badge: "ขายดี",
    imageUrl: "/images/menu/fries-sauce.svg",
    isAvailable: true,
    optionsConfig: { hasFries: true, hasPowder: true, allowNoPowder: true, freeSauceMax: 2 },
  },
  {
    id: 3,
    categoryId: 1,
    name: "เฟรนช์ฟรายส์ปูอัดราดซอสเยิ้ม",
    description: "เฟรนช์ฟรายส์ท็อปปูอัดแน่นๆ ราดซอสเยิ้ม เลือกซอสฟรีได้ 1–2 ซอส",
    price: 69,
    badge: null,
    imageUrl: "/images/menu/fries-sauce.svg",
    isAvailable: true,
    optionsConfig: { hasFries: true, hasPowder: true, allowNoPowder: true, freeSauceMax: 2 },
  },
  {
    id: 4,
    categoryId: 1,
    name: "เฟรนช์ฟรายส์เบค่อนราดซอสเยิ้ม",
    description: "เฟรนช์ฟรายส์ท็อปเบค่อนหอมกรอบ ราดซอสเยิ้ม เลือกซอสฟรีได้ 1–2 ซอส",
    price: 69,
    badge: null,
    imageUrl: "/images/menu/fries-sauce.svg",
    isAvailable: true,
    optionsConfig: { hasFries: true, hasPowder: true, allowNoPowder: true, freeSauceMax: 2 },
  },
  {
    id: 5,
    categoryId: 1,
    name: "เฟรนช์ฟรายส์ไข่กุ้งราดซอสเยิ้ม",
    description: "เฟรนช์ฟรายส์ท็อปไข่กุ้งกรุบกรอบ ราดซอสเยิ้ม เลือกซอสฟรีได้ 1–2 ซอส",
    price: 69,
    badge: null,
    imageUrl: "/images/menu/fries-sauce.svg",
    isAvailable: true,
    optionsConfig: { hasFries: true, hasPowder: true, allowNoPowder: true, freeSauceMax: 2 },
  },
  {
    id: 6,
    categoryId: 1,
    name: "เฟรนช์ฟรายส์ชีสยืดราดซอสเยิ้ม",
    description: "เฟรนช์ฟรายส์ท็อปชีสยืดจุใจ ราดซอสเยิ้ม เลือกซอสฟรีได้ 1–2 ซอส",
    price: 69,
    badge: "ยอดฮิต",
    imageUrl: "/images/menu/fries-sauce.svg",
    isAvailable: true,
    optionsConfig: { hasFries: true, hasPowder: true, allowNoPowder: true, freeSauceMax: 2 },
  },
  {
    id: 7,
    categoryId: 1,
    name: "เฟรนช์ฟรายส์ไก่กรอบราดซอสเยิ้ม",
    description: "เฟรนช์ฟรายส์คู่ไก่กรอบชิ้นโต ราดซอสเยิ้ม เลือกซอสฟรีได้ 1–2 ซอส",
    price: 79,
    badge: "แนะนำ",
    imageUrl: "/images/menu/fries-sauce.svg",
    isAvailable: true,
    optionsConfig: { hasFries: true, hasPowder: true, allowNoPowder: true, freeSauceMax: 2 },
  },
  {
    id: 8,
    categoryId: 1,
    name: "โดนัทกุ้ง (4 ชิ้น)",
    description: "โดนัทกุ้งทอดกรอบสีทอง 4 ชิ้น เนื้อกุ้งเด้ง เลือกผงเขย่าได้",
    price: 59,
    badge: null,
    imageUrl: "/images/menu/shrimp-donut.svg",
    isAvailable: true,
    optionsConfig: { hasFries: false, hasPowder: true, allowNoPowder: true },
  },
  {
    id: 9,
    categoryId: 1,
    name: "ไก่ป๊อปราดซอส",
    description: "ไก่ป๊อปทอดกรอบชิ้นพอดีคำ ราดซอสเยิ้ม เลือกซอสฟรีได้ 1–2 ซอส",
    price: 59,
    badge: null,
    imageUrl: "/images/menu/crispy-chicken.svg",
    isAvailable: true,
    optionsConfig: { hasFries: false, hasPowder: true, allowNoPowder: true, freeSauceMax: 2 },
  },
  {
    id: 10,
    categoryId: 1,
    name: "นักเก็ต (6 ชิ้น)",
    description: "นักเก็ตเนื้อไก่กรอบนอกนุ่มใน 6 ชิ้น เลือกผงเขย่าได้",
    price: 49,
    badge: null,
    imageUrl: "/images/menu/nuggets.svg",
    isAvailable: true,
    optionsConfig: { hasFries: false, hasPowder: true, allowNoPowder: true },
  },
  {
    id: 11,
    categoryId: 1,
    name: "ไก่ป๊อป",
    description: "ไก่ป๊อปทอดกรอบร้อนๆ หอมเครื่องเทศ เลือกผงเขย่าได้ 1–2 ผง",
    price: 49,
    badge: null,
    imageUrl: "/images/menu/crispy-chicken.svg",
    isAvailable: true,
    optionsConfig: { hasFries: false, hasPowder: true, allowNoPowder: true },
  },

  // ===== หมวด 2: ชุดของทอด (5 เมนู) =====
  {
    id: 12,
    categoryId: 2,
    name: "ชุดกรอบคู่ใจ (เฟรนช์ฟรายส์ + นักเก็ต + ไก่ป๊อป)",
    description: "รวม 3 ของทอดยอดฮิต เฟรนช์ฟรายส์ นักเก็ต และไก่ป๊อป ในกล่องเดียว",
    price: 69,
    badge: "คุ้มสุด",
    imageUrl: "/images/menu/hero-combo.svg",
    isAvailable: true,
    optionsConfig: { hasFries: true, hasPowder: true, allowNoPowder: true },
  },
  {
    id: 13,
    categoryId: 2,
    name: "ชุดกรอบคู่ใจ (เฟรนช์ฟรายส์ + ไก่ป๊อป)",
    description: "จับคู่เฟรนช์ฟรายส์กรอบและไก่ป๊อปเน้นๆ เลือกแบบฟรายส์และผงเขย่าได้",
    price: 69,
    badge: null,
    imageUrl: "/images/menu/hero-combo.svg",
    isAvailable: true,
    optionsConfig: { hasFries: true, hasPowder: true, allowNoPowder: true },
  },
  {
    id: 14,
    categoryId: 2,
    name: "ชุดคู่ไก่กรอบ (นักเก็ต + ไก่ป๊อป)",
    description: "สายไก่ล้วน จัดเต็มนักเก็ตคู่ไก่ป๊อปทอดกรอบ เลือกผงเขย่าได้",
    price: 69,
    badge: null,
    imageUrl: "/images/menu/nuggets.svg",
    isAvailable: true,
    optionsConfig: { hasFries: false, hasPowder: true, allowNoPowder: true },
  },
  {
    id: 15,
    categoryId: 2,
    name: "ชุดกรอบคู่ (เฟรนช์ฟรายส์ + นักเก็ต)",
    description: "เฟรนช์ฟรายส์ทอดกรอบคู่กับนักเก็ตไก่ เลือกแบบฟรายส์และผงเขย่าได้",
    price: 69,
    badge: null,
    imageUrl: "/images/menu/fries.svg",
    isAvailable: true,
    optionsConfig: { hasFries: true, hasPowder: true, allowNoPowder: true },
  },
  {
    id: 16,
    categoryId: 2,
    name: "ชุดรวมร้าน (เฟรนช์ฟรายส์ + ไก่ป๊อป + นักเก็ต + โดนัทกุ้ง + ไก่กรอบ)",
    description: "เซตใหญ่จัดเต็มครบ 5 อย่างของร้าน อิ่มคุ้มแชร์กันได้หลายคน",
    price: 129,
    badge: "จัดเต็ม",
    imageUrl: "/images/menu/hero-combo.svg",
    isAvailable: true,
    optionsConfig: { hasFries: true, hasPowder: true, allowNoPowder: true },
  },

  // ===== หมวด 3: เมนูข้าวไก่กรอบ (6 เมนู) =====
  {
    id: 17,
    categoryId: 3,
    name: "ข้าวไก่กรอบธรรมดา",
    description: "ข้าวหอมมะลิร้อนๆ เสิร์ฟคู่ไก่ทอดกรอบนอกนุ่มในสูตรเฉพาะของร้าน",
    price: 50,
    badge: null,
    imageUrl: "/images/menu/crispy-chicken-rice.svg",
    isAvailable: true,
    optionsConfig: { hasFries: false, hasPowder: false },
  },
  {
    id: 18,
    categoryId: 3,
    name: "ข้าวไก่กรอบเขย่า (1–2 ผง)",
    description: "ข้าวไก่กรอบคลุกผงเขย่าเข้มข้น เลือกผงเขย่าได้ 1–2 รสชาติ",
    price: 55,
    badge: "ขายดี",
    imageUrl: "/images/menu/crispy-chicken-rice.svg",
    isAvailable: true,
    optionsConfig: { hasFries: false, hasPowder: true, allowNoPowder: false },
  },
  {
    id: 19,
    categoryId: 3,
    name: "ข้าวไก่กรอบกะเพรา",
    description: "ไก่ทอดกรอบผัดซอสกะเพราหอมใบกะเพราแท้ เผ็ดกำลังดี ราดข้าวสวยร้อนๆ",
    price: 60,
    badge: null,
    imageUrl: "/images/menu/crispy-chicken-rice.svg",
    isAvailable: true,
    optionsConfig: { hasFries: false, hasPowder: false },
  },
  {
    id: 20,
    categoryId: 3,
    name: "ข้าวยำแซ่บไก่กรอบ",
    description: "ไก่กรอบคลุกน้ำยำแซ่บจี๊ด ข้าวคั่ว หอมแดง และมะนาวสด เสิร์ฟคู่ข้าวสวย",
    price: 60,
    badge: "แนะนำ",
    imageUrl: "/images/menu/spicy-chicken-rice.svg",
    isAvailable: true,
    optionsConfig: { hasFries: false, hasPowder: false },
  },
  {
    id: 21,
    categoryId: 3,
    name: "ข้าวไก่กรอบราดซอส (1 ซอส)",
    description: "ข้าวไก่กรอบราดซอสฉ่ำๆ เลือกซอสราดได้ 1 ซอสตามชอบ",
    price: 60,
    badge: null,
    imageUrl: "/images/menu/crispy-chicken-rice.svg",
    isAvailable: true,
    optionsConfig: { hasFries: false, hasPowder: false, freeSauceMax: 1 },
  },
  {
    id: 22,
    categoryId: 3,
    name: "ข้าวไก่กรอบราดซอส (2 ซอส)",
    description: "ข้าวไก่กรอบราดซอสจัดเต็ม 2 รสชาติในจานเดียว เลือกซอสได้สูงสุด 2 ซอส",
    price: 70,
    badge: null,
    imageUrl: "/images/menu/crispy-chicken-rice.svg",
    isAvailable: true,
    optionsConfig: { hasFries: false, hasPowder: false, freeSauceMax: 2 },
  },
];

const MOCK_MENU_ITEMS = RAW_MENU_DEFINITIONS.map(({ optionsConfig, ...item }) => ({
  ...item,
  optionGroups: buildOptionGroupsForMenu(item.id, {
    ...optionsConfig,
    // Extra sauce cups (10฿) apply ONLY to ของทอด (1) and ชุดของทอด (2)
    allowExtraSauce: item.categoryId === 1 || item.categoryId === 2,
  }),
}));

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

export function getDeliveryZoneById(zoneId) {
  return DELIVERY_ZONES.find((zone) => zone.id === zoneId) || DELIVERY_ZONES[0];
}

export function calculateDeliveryFee(zoneId) {
  return getDeliveryZoneById(zoneId).fee;
}

export function getShopSettings() {
  return MOCK_SHOP_SETTINGS;
}

/**
 * Pure domain mapping for storefront open/closed display.
 * Driven by `shop.isOpen` so future backend toggle updates UI automatically.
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

export function getCategories() {
  return MOCK_CATEGORIES;
}

export function getMenuItems() {
  return MOCK_MENU_ITEMS;
}

export function findMenuItemById(menuItemId) {
  return MOCK_MENU_ITEMS.find((item) => item.id === Number(menuItemId)) || null;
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

/**
 * Mirrors future backend price calculation:
 * Resolves authoritative item/option prices & validates min/max selections from catalog using IDs only.
 */
export function resolveOrderItemsFromCatalog(payloadItems) {
  let subtotalAmount = 0;

  const resolvedItems = payloadItems.map((entry) => {
    const menuItem = findMenuItemById(entry.menuItemId);
    if (!menuItem || !menuItem.isAvailable) {
      throw new Error("พบเมนูที่ไม่พร้อมจำหน่าย กรุณาตรวจสอบตะกร้าอีกครั้ง");
    }

    const quantity = Math.max(1, Number(entry.quantity) || 1);
    const idCounts = new Map();
    for (const rawId of entry.selectedOptionIds || []) {
      const id = Number(rawId);
      idCounts.set(id, (idCounts.get(id) || 0) + 1);
    }

    const addonsSnapshot = [];
    let addonsTotalPerUnit = 0;

    for (const group of menuItem.optionGroups || []) {
      const matched = [];
      let totalSelectedCount = 0;

      for (const opt of group.options) {
        const count = opt.isAvailable ? idCounts.get(opt.id) || 0 : 0;
        if (count > 0) {
          const validCount = opt.allowQuantity ? count : 1;
          matched.push({ opt, count: validCount });
          totalSelectedCount += validCount;
        }
      }

      const minSelections = group.minSelections ?? (group.isRequired ? 1 : 0);
      const maxSelections =
        group.maxSelections ?? (group.selectionType === "single" ? 1 : null);

      if (totalSelectedCount < minSelections) {
        throw new Error(`กรุณาเลือก "${group.name}" สำหรับเมนู ${menuItem.name}`);
      }

      if (maxSelections !== null && totalSelectedCount > maxSelections) {
        throw new Error(
          `กลุ่ม "${group.name}" เลือกได้สูงสุด ${maxSelections} รายการ`
        );
      }

      for (const { opt, count } of matched) {
        addonsTotalPerUnit += opt.extraPrice * count;
        addonsSnapshot.push({
          optionId: opt.id,
          groupName: group.name,
          name: opt.name,
          extraPrice: opt.extraPrice,
          quantity: count,
        });
      }
    }

    const lineTotal = (menuItem.price + addonsTotalPerUnit) * quantity;
    subtotalAmount += lineTotal;

    return {
      menuItemId: menuItem.id,
      itemNameSnapshot: menuItem.name,
      unitPriceSnapshot: menuItem.price,
      addonsSnapshot,
      itemNote: (entry.itemNote || "").trim(),
      quantity,
      lineTotal,
    };
  });

  return { resolvedItems, subtotalAmount };
}
