const adminDashboardRepository = require("../repositories/adminDashboardRepository");
const shopService = require("./shopService");

const MAX_RANGE_DAYS = 90;

function createHttpError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function parseUtcDate(dateStr) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ""));
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

function formatUtcDate(date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function shiftDateString(dateStr, deltaDays) {
  const base = parseUtcDate(dateStr);
  if (!base) return dateStr;
  base.setUTCDate(base.getUTCDate() + deltaDays);
  return formatUtcDate(base);
}

function diffDaysInclusive(startStr, endStr) {
  const start = parseUtcDate(startStr);
  const end = parseUtcDate(endStr);
  if (!start || !end) return null;
  const diffMs = end.getTime() - start.getTime();
  return Math.floor(diffMs / 86_400_000) + 1;
}

function resolveDateRange({ preset = "today", startDate, endDate } = {}) {
  const today = shopService.getTodayDateTH();

  if (preset === "custom" || (startDate && endDate)) {
    const resolvedStart = startDate || today;
    const resolvedEnd = endDate || resolvedStart;
    const days = diffDaysInclusive(resolvedStart, resolvedEnd);

    if (days === null) {
      throw createHttpError("วันที่ที่เลือกไม่ถูกต้อง", 400);
    }
    if (days <= 0) {
      throw createHttpError("วันที่เริ่มต้นต้องไม่มากกว่าวันที่สิ้นสุด", 400);
    }
    if (days > MAX_RANGE_DAYS) {
      throw createHttpError(
        `สามารถดูรายงานย้อนหลังได้สูงสุดครั้งละ ${MAX_RANGE_DAYS} วัน`,
        400
      );
    }

    return {
      preset: "custom",
      startDate: resolvedStart,
      endDate: resolvedEnd,
      daysCount: days,
    };
  }

  if (preset === "7d") {
    return {
      preset: "7d",
      startDate: shiftDateString(today, -6),
      endDate: today,
      daysCount: 7,
    };
  }

  if (preset === "30d") {
    return {
      preset: "30d",
      startDate: shiftDateString(today, -29),
      endDate: today,
      daysCount: 30,
    };
  }

  if (preset === "this_month") {
    const monthStart = `${today.slice(0, 7)}-01`;
    return {
      preset: "this_month",
      startDate: monthStart,
      endDate: today,
      daysCount: diffDaysInclusive(monthStart, today) || 1,
    };
  }

  return {
    preset: "today",
    startDate: today,
    endDate: today,
    daysCount: 1,
  };
}

function buildZeroFilledDailySeries(startDate, daysCount, orderRows, itemRows) {
  const ordersByDate = new Map(orderRows.map((row) => [row.order_date, row]));
  const itemsByDate = new Map(
    itemRows.map((row) => [row.order_date, Number(row.total_items_sold) || 0])
  );

  const series = [];
  for (let i = 0; i < daysCount; i += 1) {
    const dateKey = shiftDateString(startDate, i);
    const orderRow = ordersByDate.get(dateKey);
    series.push({
      date: dateKey,
      confirmedOrders: Number(orderRow?.confirmed_orders) || 0,
      completedOrders: Number(orderRow?.completed_orders) || 0,
      pendingOrders: Number(orderRow?.pending_orders) || 0,
      cancelledOrders: Number(orderRow?.cancelled_orders) || 0,
      totalRevenue: Number(orderRow?.total_revenue) || 0,
      subtotalRevenue: Number(orderRow?.subtotal_revenue) || 0,
      deliveryFeeRevenue: Number(orderRow?.delivery_fee_revenue) || 0,
      totalItemsSold: itemsByDate.get(dateKey) || 0,
    });
  }

  return series;
}

async function getSalesDashboard(query = {}) {
  const range = resolveDateRange(query);

  const [summaryRow, dailyOrderRows, dailyItemRows, topMenuRows] =
    await Promise.all([
      adminDashboardRepository.getOrderSummaryByDateRange(range),
      adminDashboardRepository.getDailyOrderSeriesByDateRange(range),
      adminDashboardRepository.getDailyItemQuantitiesByDateRange(range),
      adminDashboardRepository.getTopMenuSalesByDateRange(range),
    ]);

  const confirmedOrders = Number(summaryRow?.confirmed_orders) || 0;
  const totalRevenue = Number(summaryRow?.total_revenue) || 0;
  const subtotalRevenue = Number(summaryRow?.subtotal_revenue) || 0;
  const deliveryFeeRevenue = Number(summaryRow?.delivery_fee_revenue) || 0;
  const totalItemsSold = topMenuRows.reduce(
    (sum, row) => sum + (Number(row.total_quantity) || 0),
    0
  );
  const totalMenuSales = topMenuRows.reduce(
    (sum, row) => sum + (Number(row.total_sales) || 0),
    0
  );
  const averageOrderValue =
    confirmedOrders > 0 ? Math.round((totalRevenue / confirmedOrders) * 100) / 100 : 0;

  const dailySeries = buildZeroFilledDailySeries(
    range.startDate,
    range.daysCount,
    dailyOrderRows,
    dailyItemRows
  );

  const menuBreakdown = topMenuRows.map((row) => {
    const totalQuantity = Number(row.total_quantity) || 0;
    const totalSales = Number(row.total_sales) || 0;
    return {
      itemName: row.item_name,
      totalQuantity,
      totalSales,
      orderCount: Number(row.order_count) || 0,
      quantitySharePercent:
        totalItemsSold > 0
          ? Math.round((totalQuantity / totalItemsSold) * 1000) / 10
          : 0,
      salesSharePercent:
        totalMenuSales > 0
          ? Math.round((totalSales / totalMenuSales) * 1000) / 10
          : 0,
    };
  });

  return {
    range,
    summary: {
      totalOrders: Number(summaryRow?.total_orders) || 0,
      confirmedOrders,
      completedOrders: Number(summaryRow?.completed_orders) || 0,
      pendingOrders: Number(summaryRow?.pending_orders) || 0,
      cancelledOrders: Number(summaryRow?.cancelled_orders) || 0,
      totalRevenue,
      subtotalRevenue,
      deliveryFeeRevenue,
      pendingRevenue: Number(summaryRow?.pending_revenue) || 0,
      averageOrderValue,
      totalItemsSold,
      reviewCount: Number(summaryRow?.review_count) || 0,
      avgRating: Number(summaryRow?.avg_rating) || 0,
    },
    dailySeries,
    menuBreakdown,
  };
}

module.exports = {
  getSalesDashboard,
};
