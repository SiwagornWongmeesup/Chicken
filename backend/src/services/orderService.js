const crypto = require("crypto");
const orderRepository = require("../repositories/orderRepository");
const shopRepository = require("../repositories/shopRepository");
const shopService = require("./shopService");
const storageService = require("./storageService");
const pushNotificationService = require("./pushNotificationService");

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ACTIVE_QUEUE_STATUSES = new Set(["pending", "preparing"]);
const MAX_LOOKUP_TOKENS = 10;

function createHttpError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function isValidThaiPhone(phone) {
  const digitsOnly = String(phone || "").replace(/[\s-]/g, "");
  return /^0\d{8,9}$/.test(digitsOnly);
}

function resolveDeliveryZone(zoneId) {
  const matched = shopService.DELIVERY_ZONES.find((z) => z.id === zoneId);
  return matched || shopService.DELIVERY_ZONES[0];
}

function formatDateOnly(value) {
  if (!value) return "";
  if (typeof value === "string") return value.slice(0, 10);
  if (value instanceof Date) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, "0");
    const day = String(value.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  return String(value);
}

function mapOrderResponse(orderRow, itemRows, queuesAhead) {
  const statusTimestamps = {
    pending: orderRow.created_at,
  };
  if (orderRow.preparing_at) statusTimestamps.preparing = orderRow.preparing_at;
  if (orderRow.ready_at) statusTimestamps.ready = orderRow.ready_at;
  if (orderRow.delivering_at) statusTimestamps.delivering = orderRow.delivering_at;
  if (orderRow.completed_at) statusTimestamps.completed = orderRow.completed_at;
  if (orderRow.cancelled_at) statusTimestamps.cancelled = orderRow.cancelled_at;

  return {
    id: Number(orderRow.id),
    orderDate: formatDateOnly(orderRow.order_date),
    queueNumber: Number(orderRow.queue_number),
    trackingToken: orderRow.tracking_token,
    customerName: orderRow.customer_name,
    customerPhone: orderRow.customer_phone,
    deliveryAddress: orderRow.delivery_address,
    customerNote: orderRow.customer_note || "",
    subtotalAmount: Number(orderRow.subtotal_amount),
    deliveryFee: Number(orderRow.delivery_fee),
    totalAmount: Number(orderRow.total_amount),
    slipImageUrl: orderRow.slip_image_url,
    status: orderRow.status,
    cancelReason: orderRow.cancel_reason || null,
    queuesAhead,
    lineNotifiedAt: orderRow.line_notified_at || null,
    createdAt: orderRow.created_at,
    updatedAt: orderRow.updated_at,
    statusTimestamps,
    review: orderRow.review_rating
      ? {
          rating: Number(orderRow.review_rating),
          comment: orderRow.review_comment || "",
          createdAt: orderRow.reviewed_at,
        }
      : null,
    items: itemRows.map((row) => ({
      id: Number(row.id),
      menuItemId: row.menu_item_id === null ? null : Number(row.menu_item_id),
      itemNameSnapshot: row.item_name_snapshot,
      unitPriceSnapshot: Number(row.unit_price_snapshot),
      addonsSnapshot: Array.isArray(row.options_snapshot) ? row.options_snapshot : [],
      itemNote: row.item_note || "",
      quantity: Number(row.quantity),
      lineTotal: Number(row.line_total),
    })),
  };
}

/**
 * Resolves authoritative item/option prices & enforces group min/max/exclusive rules from PostgreSQL.
 */
async function resolveAndValidateOrderItems(payloadItems) {
  const uniqueMenuIds = [...new Set(payloadItems.map((entry) => Number(entry.menuItemId)))];
  const menuRows = await orderRepository.findMenuItemsByIds(uniqueMenuIds);
  const menuById = new Map(menuRows.map((row) => [Number(row.id), row]));

  const groupRows = await shopRepository.findOptionGroupsByMenuItemIds(uniqueMenuIds);
  const groupIds = groupRows.map((row) => Number(row.id));
  const optionRows = await shopRepository.findOptionsByGroupIds(groupIds);

  const optionsByGroupId = new Map();
  for (const row of optionRows) {
    const groupId = Number(row.group_id);
    if (!optionsByGroupId.has(groupId)) {
      optionsByGroupId.set(groupId, []);
    }
    optionsByGroupId.get(groupId).push(row);
  }

  const groupsByMenuItemId = new Map();
  for (const row of groupRows) {
    const menuItemId = Number(row.menu_item_id);
    if (!groupsByMenuItemId.has(menuItemId)) {
      groupsByMenuItemId.set(menuItemId, []);
    }
    groupsByMenuItemId.get(menuItemId).push(row);
  }

  let subtotalAmount = 0;

  const resolvedItems = payloadItems.map((entry) => {
    const menuId = Number(entry.menuItemId);
    const menuRow = menuById.get(menuId);
    if (!menuRow || !menuRow.is_available) {
      throw createHttpError("พบเมนูที่ไม่พร้อมจำหน่าย กรุณาตรวจสอบตะกร้าอีกครั้ง", 400);
    }

    const quantity = Math.max(1, Number(entry.quantity) || 1);
    const idCounts = new Map();
    for (const rawId of entry.selectedOptionIds || []) {
      const optId = Number(rawId);
      idCounts.set(optId, (idCounts.get(optId) || 0) + 1);
    }

    const menuGroups = groupsByMenuItemId.get(menuId) || [];
    const addonsSnapshot = [];
    let addonsTotalPerUnit = 0;

    for (const group of menuGroups) {
      const groupId = Number(group.id);
      const groupOptions = optionsByGroupId.get(groupId) || [];
      const matched = [];
      let totalSelectedCount = 0;
      let hasExclusiveSelected = false;

      for (const opt of groupOptions) {
        const optId = Number(opt.id);
        const requestedCount = idCounts.get(optId) || 0;
        if (requestedCount <= 0) continue;

        if (!opt.is_available) {
          throw createHttpError(
            `ตัวเลือก "${opt.name}" ของเมนู ${menuRow.name} หมดชั่วคราว`,
            400
          );
        }

        const validCount = opt.allow_quantity ? requestedCount : 1;
        matched.push({ opt, count: validCount });
        totalSelectedCount += validCount;
        if (opt.is_exclusive) {
          hasExclusiveSelected = true;
        }
      }

      if (hasExclusiveSelected && matched.length > 1) {
        throw createHttpError(
          `ไม่สามารถเลือกตัวเลือกอื่นร่วมกับตัวเลือกแบบไม่รวมใน "${group.name}" ได้`,
          400
        );
      }

      const minSelections = Number(group.min_selections ?? (group.is_required ? 1 : 0));
      const maxSelections =
        group.max_selections !== null
          ? Number(group.max_selections)
          : group.selection_type === "single"
            ? 1
            : null;

      if (totalSelectedCount < minSelections) {
        throw createHttpError(`กรุณาเลือก "${group.name}" สำหรับเมนู ${menuRow.name}`, 400);
      }

      if (maxSelections !== null && totalSelectedCount > maxSelections) {
        throw createHttpError(
          `กลุ่ม "${group.name}" เลือกได้สูงสุด ${maxSelections} รายการ`,
          400
        );
      }

      for (const { opt, count } of matched) {
        const extraPrice = Number(opt.extra_price);
        addonsTotalPerUnit += extraPrice * count;
        addonsSnapshot.push({
          optionId: Number(opt.id),
          groupName: group.name,
          name: opt.name,
          extraPrice,
          quantity: count,
        });
      }
    }

    const unitPrice = Number(menuRow.price);
    const lineTotal = (unitPrice + addonsTotalPerUnit) * quantity;
    subtotalAmount += lineTotal;

    return {
      menuItemId: menuId,
      itemNameSnapshot: menuRow.name,
      unitPriceSnapshot: unitPrice,
      addonsSnapshot,
      itemNote: (entry.itemNote || "").trim(),
      quantity,
      lineTotal,
    };
  });

  return { resolvedItems, subtotalAmount };
}

async function createOrder(input) {
  const shopRow = await shopRepository.findShopSettings();
  if (!shopRow || !shopRow.is_open) {
    throw createHttpError("ขณะนี้ร้านปิดรับออเดอร์ชั่วคราว", 400);
  }

  const customerName = input.customerName.trim();
  const customerPhone = input.customerPhone.trim();
  const deliveryAddress = input.deliveryAddress.trim();
  const customerNote = (input.customerNote || "").trim();

  if (!isValidThaiPhone(customerPhone)) {
    throw createHttpError("กรุณากรอกเบอร์โทรศัพท์ที่ถูกต้อง (9–10 หลัก ขึ้นต้นด้วย 0)", 400);
  }

  const { resolvedItems, subtotalAmount } = await resolveAndValidateOrderItems(input.items);
  const deliveryZone = resolveDeliveryZone(input.deliveryZone);
  const deliveryFee = Number(deliveryZone.fee);
  const totalAmount = subtotalAmount + deliveryFee;

  const slipImageUrl = await storageService.saveSlipImage(input.slipImageUrl);
  const orderDate = shopService.getTodayDateTH();
  const trackingToken = crypto.randomUUID();

  try {
    const { orderRow, itemRows } = await orderRepository.createOrderWithItems({
      orderDate,
      trackingToken,
      customerName,
      customerPhone,
      deliveryAddress,
      customerNote,
      subtotalAmount,
      deliveryFee,
      totalAmount,
      slipImageUrl,
      items: resolvedItems,
    });

    const queuesAhead = await orderRepository.countQueuesAhead(
      formatDateOnly(orderRow.order_date),
      Number(orderRow.queue_number)
    );

    const response = mapOrderResponse(orderRow, itemRows, queuesAhead);
    void pushNotificationService.notifyNewOrder(response);
    return response;
  } catch (err) {
    await storageService.deleteSlipImage(slipImageUrl);
    throw err;
  }
}

async function getOrderByToken(trackingToken) {
  if (typeof trackingToken !== "string" || !UUID_REGEX.test(trackingToken)) {
    throw createHttpError("ไม่พบข้อมูลออเดอร์ที่ต้องการตรวจสอบ", 404);
  }

  const found = await orderRepository.findOrderByTrackingToken(trackingToken);
  if (!found) {
    throw createHttpError("ไม่พบข้อมูลออเดอร์ที่ต้องการตรวจสอบ", 404);
  }

  const { orderRow, itemRows } = found;
  const queuesAhead = ACTIVE_QUEUE_STATUSES.has(orderRow.status)
    ? await orderRepository.countQueuesAhead(
        formatDateOnly(orderRow.order_date),
        Number(orderRow.queue_number)
      )
    : 0;

  return mapOrderResponse(orderRow, itemRows, queuesAhead);
}

async function getOrdersByTokens(rawTokens) {
  if (!Array.isArray(rawTokens) || rawTokens.length === 0) {
    return [];
  }

  const validTokens = [];
  const seen = new Set();
  for (const token of rawTokens) {
    if (typeof token !== "string") continue;
    const trimmed = token.trim();
    if (!UUID_REGEX.test(trimmed) || seen.has(trimmed)) continue;
    seen.add(trimmed);
    validTokens.push(trimmed);
    if (validTokens.length >= MAX_LOOKUP_TOKENS) break;
  }

  if (validTokens.length === 0) {
    return [];
  }

  const { orderRows, itemRows } =
    await orderRepository.findOrdersByTrackingTokens(validTokens);

  if (orderRows.length === 0) {
    return [];
  }

  const itemsByOrderId = new Map();
  for (const item of itemRows) {
    const orderId = Number(item.order_id);
    if (!itemsByOrderId.has(orderId)) {
      itemsByOrderId.set(orderId, []);
    }
    itemsByOrderId.get(orderId).push(item);
  }

  const activeOrderIds = orderRows
    .filter((row) => ACTIVE_QUEUE_STATUSES.has(row.status))
    .map((row) => Number(row.id));

  const queuesAheadById =
    await orderRepository.countQueuesAheadByOrderIds(activeOrderIds);

  return orderRows.map((row) => {
    const orderId = Number(row.id);
    return mapOrderResponse(
      row,
      itemsByOrderId.get(orderId) || [],
      queuesAheadById.get(orderId) || 0
    );
  });
}

async function submitOrderReview(trackingToken, { rating, comment }) {
  if (typeof trackingToken !== "string" || !UUID_REGEX.test(trackingToken)) {
    throw createHttpError("ไม่พบข้อมูลออเดอร์", 404);
  }

  const found = await orderRepository.findOrderByTrackingToken(trackingToken);
  if (!found) {
    throw createHttpError("ไม่พบข้อมูลออเดอร์", 404);
  }

  const { orderRow, itemRows } = found;
  if (orderRow.status !== "completed") {
    throw createHttpError("สามารถส่งรีวิวได้หลังจัดส่งสำเร็จแล้วเท่านั้น", 400);
  }

  if (orderRow.review_rating !== null && orderRow.review_rating !== undefined) {
    throw createHttpError("ออเดอร์นี้ได้ส่งรีวิวไปแล้ว", 409);
  }

  const updatedRow = await orderRepository.saveOrderReview(orderRow.id, {
    rating: Number(rating),
    comment: (comment || "").trim(),
  });

  const response = mapOrderResponse(updatedRow, itemRows, 0);
  void pushNotificationService.notifyNewReview(response);
  return response;
}

module.exports = {
  createOrder,
  getOrderByToken,
  getOrdersByTokens,
  submitOrderReview,
};
