const shopRepository = require("../repositories/shopRepository");

const MENU_CACHE_TTL_MS = 60_000;
let cachedMenuCatalog = null;
let menuCatalogExpiresAt = 0;
let menuCatalogInFlight = null;
let menuCacheGeneration = 0;

function invalidateMenuCache() {
  menuCacheGeneration += 1;
  cachedMenuCatalog = null;
  menuCatalogExpiresAt = 0;
  menuCatalogInFlight = null;
}

const DELIVERY_ZONES = [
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

function getTodayDateTH() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

function mapShopRow(row) {
  return {
    id: Number(row.id),
    shopName: row.shop_name,
    tagline: row.tagline || "",
    heroTitle: row.hero_title || "",
    isOpen: Boolean(row.is_open),
    bankName: row.bank_name || "",
    bankShortCode: row.bank_short_code || "",
    bankAccountNumber: row.bank_account_number || "",
    bankAccountName: row.bank_account_name || "",
    deliveryFee: Number(row.delivery_fee || 0),
    announcement: {
      enabled: Boolean(row.announcement_enabled),
      title: row.announcement_title || "",
      message: row.announcement_message || "",
      version: Number(row.announcement_version) || 1,
      updatedAt: row.announcement_updated_at || null,
    },
    updatedAt: row.updated_at,
  };
}

async function getShopOverview() {
  const today = getTodayDateTH();
  const [settingsRow, activeQueueCount] = await Promise.all([
    shopRepository.findShopSettings(),
    shopRepository.countActiveQueueByDate(today),
  ]);

  if (!settingsRow) {
    const err = new Error("ไม่พบข้อมูลการตั้งค่าร้านในระบบ");
    err.statusCode = 404;
    throw err;
  }

  return {
    shop: mapShopRow(settingsRow),
    activeQueueCount,
    orderDate: today,
    deliveryZones: DELIVERY_ZONES,
  };
}

async function fetchMenuCatalogFromDb() {
  const categoryRows = await shopRepository.findActiveCategories();
  const categories = categoryRows.map((row) => ({
    id: Number(row.id),
    name: row.name,
    sortOrder: Number(row.sort_order),
    isActive: Boolean(row.is_active),
  }));

  const categoryIds = categories.map((cat) => cat.id);
  const menuRows = await shopRepository.findMenuItemsByCategoryIds(categoryIds);
  const menuItemIds = menuRows.map((row) => Number(row.id));

  const groupRows = await shopRepository.findOptionGroupsByMenuItemIds(menuItemIds);
  const groupIds = groupRows.map((row) => Number(row.id));

  const optionRows = await shopRepository.findOptionsByGroupIds(groupIds);

  const optionsByGroupId = new Map();
  for (const row of optionRows) {
    const groupId = Number(row.group_id);
    if (!optionsByGroupId.has(groupId)) {
      optionsByGroupId.set(groupId, []);
    }
    optionsByGroupId.get(groupId).push({
      id: Number(row.id),
      groupId,
      name: row.name,
      extraPrice: Number(row.extra_price),
      allowQuantity: Boolean(row.allow_quantity),
      unitLabel: row.unit_label || null,
      isExclusive: Boolean(row.is_exclusive),
      isAvailable: Boolean(row.is_available),
      sortOrder: Number(row.sort_order),
    });
  }

  const groupsByMenuItemId = new Map();
  for (const row of groupRows) {
    const menuItemId = Number(row.menu_item_id);
    const groupId = Number(row.id);
    if (!groupsByMenuItemId.has(menuItemId)) {
      groupsByMenuItemId.set(menuItemId, []);
    }
    groupsByMenuItemId.get(menuItemId).push({
      id: groupId,
      menuItemId,
      name: row.name,
      isRequired: Boolean(row.is_required),
      selectionType: row.selection_type,
      minSelections: Number(row.min_selections),
      maxSelections: row.max_selections === null ? null : Number(row.max_selections),
      sortOrder: Number(row.sort_order),
      options: optionsByGroupId.get(groupId) || [],
    });
  }

  const menuItems = menuRows.map((row) => {
    const id = Number(row.id);
    return {
      id,
      categoryId: Number(row.category_id),
      name: row.name,
      description: row.description || "",
      price: Number(row.price),
      imageUrl: row.image_url || "",
      badge: row.badge || null,
      isAvailable: Boolean(row.is_available),
      sortOrder: Number(row.sort_order),
      optionGroups: groupsByMenuItemId.get(id) || [],
    };
  });

  return {
    categories,
    menuItems,
  };
}

/**
 * Returns storefront menu catalog using a 60s server-side in-memory cache
 * with in-flight deduplication and instant invalidation when admin edits menu.
 */
async function getMenuCatalog() {
  const now = Date.now();
  if (cachedMenuCatalog && now < menuCatalogExpiresAt) {
    return cachedMenuCatalog;
  }

  if (menuCatalogInFlight) {
    return menuCatalogInFlight;
  }

  const generation = menuCacheGeneration;
  const promise = fetchMenuCatalogFromDb()
    .then((catalog) => {
      if (generation === menuCacheGeneration) {
        cachedMenuCatalog = catalog;
        menuCatalogExpiresAt = Date.now() + MENU_CACHE_TTL_MS;
      }
      return catalog;
    })
    .finally(() => {
      if (menuCatalogInFlight === promise) {
        menuCatalogInFlight = null;
      }
    });

  menuCatalogInFlight = promise;
  return promise;
}

module.exports = {
  DELIVERY_ZONES,
  getTodayDateTH,
  getShopOverview,
  getMenuCatalog,
  invalidateMenuCache,
};
