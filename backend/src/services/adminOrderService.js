const adminOrderRepository = require("../repositories/adminOrderRepository");
const shopService = require("./shopService");

const ALL_STATUSES = [
  "pending",
  "preparing",
  "ready",
  "delivering",
  "completed",
  "cancelled",
];

const ALLOWED_TRANSITIONS = Object.freeze({
  pending: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["delivering", "cancelled"],
  delivering: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
});

const STATUS_LABELS_TH = Object.freeze({
  pending: "รอตรวจสลิป",
  preparing: "กำลังทำ",
  ready: "ทำเสร็จ",
  delivering: "กำลังจัดส่ง",
  completed: "ส่งสำเร็จ",
  cancelled: "ยกเลิก",
});

function createHttpError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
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

function mapAdminOrder(orderRow, itemRows) {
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
    allowedNextStatuses: ALLOWED_TRANSITIONS[orderRow.status] || [],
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
      menuImageUrl: row.menu_image_url || "",
      itemNameSnapshot: row.item_name_snapshot,
      unitPriceSnapshot: Number(row.unit_price_snapshot),
      addonsSnapshot: Array.isArray(row.options_snapshot) ? row.options_snapshot : [],
      itemNote: row.item_note || "",
      quantity: Number(row.quantity),
      lineTotal: Number(row.line_total),
    })),
  };
}

function buildStatusCounts(countRows) {
  const counts = { all: 0 };
  for (const status of ALL_STATUSES) {
    counts[status] = 0;
  }

  for (const row of countRows) {
    if (Object.prototype.hasOwnProperty.call(counts, row.status)) {
      const value = Number(row.count) || 0;
      counts[row.status] = value;
      counts.all += value;
    }
  }

  return counts;
}

async function listOrders({ date, status = "all", search = "" } = {}) {
  const orderDate = date || shopService.getTodayDateTH();
  const normalizedSearch = String(search || "").trim();

  const [orderRows, countRows] = await Promise.all([
    adminOrderRepository.findOrders({
      orderDate,
      status,
      search: normalizedSearch,
    }),
    adminOrderRepository.countOrdersByStatus(orderDate),
  ]);

  const orderIds = orderRows.map((row) => Number(row.id));
  const allItemRows = await adminOrderRepository.findOrderItemsByOrderIds(orderIds);

  const itemsByOrderId = new Map();
  for (const itemRow of allItemRows) {
    const orderId = Number(itemRow.order_id);
    if (!itemsByOrderId.has(orderId)) {
      itemsByOrderId.set(orderId, []);
    }
    itemsByOrderId.get(orderId).push(itemRow);
  }

  const counts = buildStatusCounts(countRows);
  const orders = orderRows.map((orderRow) =>
    mapAdminOrder(orderRow, itemsByOrderId.get(Number(orderRow.id)) || [])
  );

  return {
    orderDate,
    counts,
    activeQueueCount: counts.pending + counts.preparing,
    orders,
  };
}

async function updateOrderStatus({ orderId, status, cancelReason = "" }) {
  const numericOrderId = Number(orderId);
  if (!Number.isInteger(numericOrderId) || numericOrderId <= 0) {
    throw createHttpError("รหัสออเดอร์ไม่ถูกต้อง", 400);
  }

  const existingOrder = await adminOrderRepository.findOrderById(numericOrderId);
  if (!existingOrder) {
    throw createHttpError("ไม่พบออเดอร์ที่ต้องการอัปเดต", 404);
  }

  const currentStatus = existingOrder.status;
  if (currentStatus === status) {
    throw createHttpError(
      `ออเดอร์นี้อยู่ในสถานะ "${STATUS_LABELS_TH[status] || status}" อยู่แล้ว`,
      409
    );
  }

  const allowedNext = ALLOWED_TRANSITIONS[currentStatus] || [];
  if (!allowedNext.includes(status)) {
    throw createHttpError(
      `ไม่สามารถเปลี่ยนสถานะจาก "${STATUS_LABELS_TH[currentStatus] || currentStatus}" เป็น "${STATUS_LABELS_TH[status] || status}" ได้`,
      400
    );
  }

  const trimmedReason = String(cancelReason || "").trim();
  if (status === "cancelled" && !trimmedReason) {
    throw createHttpError("กรุณาระบุเหตุผลในการยกเลิกออเดอร์", 400);
  }

  const updatedRow = await adminOrderRepository.updateOrderStatusAtomic({
    orderId: numericOrderId,
    expectedCurrentStatus: currentStatus,
    nextStatus: status,
    cancelReason: status === "cancelled" ? trimmedReason : null,
  });

  if (!updatedRow) {
    throw createHttpError(
      "สถานะของออเดอร์นี้เพิ่งถูกเปลี่ยนแปลงจากหน้าจออื่น กรุณารีเฟรชรายการแล้วลองใหม่",
      409
    );
  }

  const itemRows = await adminOrderRepository.findOrderItemsByOrderIds([numericOrderId]);
  return mapAdminOrder(updatedRow, itemRows);
}

module.exports = {
  ALL_STATUSES,
  ALLOWED_TRANSITIONS,
  listOrders,
  updateOrderStatus,
};
