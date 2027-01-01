const adminFinanceRepository = require("../repositories/adminFinanceRepository");
const shopService = require("./shopService");

const INCOME_CATEGORIES = ["หน้าร้าน", "เดลิเวอรี่", "ออนไลน์", "อื่นๆ"];
const EXPENSE_CATEGORIES = ["วัตถุดิบ", "แพ็กเกจจิ้ง", "ค่าแก๊ส", "ค่าส่ง", "อื่นๆ"];
const MAX_RANGE_DAYS = 90;

function createHttpError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function roundTwo(value) {
  return Math.round(Number(value || 0) * 100) / 100;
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
  return Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1;
}

function resolveDateRange({ preset = "this_month", startDate, endDate, month } = {}) {
  const today = shopService.getTodayDateTH();

  if (preset === "custom" || (startDate && endDate)) {
    const resolvedStart = startDate || today;
    const resolvedEnd = endDate || resolvedStart;
    const daysCount = diffDaysInclusive(resolvedStart, resolvedEnd);

    if (daysCount === null) {
      throw createHttpError("วันที่ที่เลือกไม่ถูกต้อง", 400);
    }
    if (daysCount <= 0) {
      throw createHttpError("วันที่เริ่มต้นต้องไม่มากกว่าวันที่สิ้นสุด", 400);
    }
    if (daysCount > MAX_RANGE_DAYS) {
      throw createHttpError(
        `สามารถดูรายงานย้อนหลังได้สูงสุดครั้งละ ${MAX_RANGE_DAYS} วัน`,
        400
      );
    }

    return {
      preset: "custom",
      startDate: resolvedStart,
      endDate: resolvedEnd,
      daysCount,
    };
  }

  if (month && /^\d{4}-\d{2}$/.test(month)) {
    const [y, m] = month.split("-").map(Number);
    if (m < 1 || m > 12) {
      throw createHttpError("เดือนที่เลือกไม่ถูกต้อง", 400);
    }
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return {
      preset: "custom",
      startDate: `${month}-01`,
      endDate: `${month}-${String(daysInMonth).padStart(2, "0")}`,
      daysCount: daysInMonth,
    };
  }

  if (preset === "today") {
    return {
      preset: "today",
      startDate: today,
      endDate: today,
      daysCount: 1,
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

  // Default: this_month (from 1st of current Thailand month to today)
  const monthStart = `${today.slice(0, 7)}-01`;
  return {
    preset: "this_month",
    startDate: monthStart,
    endDate: today,
    daysCount: diffDaysInclusive(monthStart, today) || 1,
  };
}

function mapTransaction(row) {
  return {
    id: Number(row.id),
    transactionDate: row.transaction_date,
    type: row.type,
    category: row.category,
    title: row.title,
    amount: Number(row.amount),
    createdAt: row.created_at,
  };
}

async function getFinanceOverview(query = {}) {
  const range = resolveDateRange(query);

  const [
    onlineDailyRows,
    financeDailyRows,
    transactionRows,
    menuRows,
    menuSoldRows,
  ] = await Promise.all([
    adminFinanceRepository.getOnlineOrderDailyRevenue(range),
    adminFinanceRepository.getFinanceDailyTotals(range),
    adminFinanceRepository.findTransactionsByDateRange(range),
    adminFinanceRepository.findAllMenusWithCost(),
    adminFinanceRepository.getMenuSoldQuantitiesByDateRange(range),
  ]);

  const onlineByDate = new Map(
    onlineDailyRows.map((row) => [
      row.order_date,
      {
        orderCount: Number(row.order_count) || 0,
        revenue: Number(row.total_revenue) || 0,
      },
    ])
  );

  const financeByDate = new Map(
    financeDailyRows.map((row) => [
      row.transaction_date,
      {
        manualIncome: Number(row.manual_income) || 0,
        totalExpense: Number(row.total_expense) || 0,
        ingredientExpense: Number(row.ingredient_expense) || 0,
      },
    ])
  );

  let totalOnlineRevenue = 0;
  let totalOnlineOrders = 0;
  let totalManualIncome = 0;
  let totalExpense = 0;
  let ingredientExpense = 0;

  const dailyChart = [];
  for (let i = 0; i < range.daysCount; i += 1) {
    const dateKey = shiftDateString(range.startDate, i);
    const online = onlineByDate.get(dateKey);
    const finance = financeByDate.get(dateKey);

    const onlineRevenue = online?.revenue || 0;
    const onlineOrders = online?.orderCount || 0;
    const manualIncome = finance?.manualIncome || 0;
    const dayIncome = roundTwo(onlineRevenue + manualIncome);
    const dayExpense = roundTwo(finance?.totalExpense || 0);
    const dayIngredient = roundTwo(finance?.ingredientExpense || 0);

    totalOnlineRevenue = roundTwo(totalOnlineRevenue + onlineRevenue);
    totalOnlineOrders += onlineOrders;
    totalManualIncome = roundTwo(totalManualIncome + manualIncome);
    totalExpense = roundTwo(totalExpense + dayExpense);
    ingredientExpense = roundTwo(ingredientExpense + dayIngredient);

    dailyChart.push({
      date: dateKey,
      onlineRevenue,
      manualIncome,
      totalIncome: dayIncome,
      totalExpense: dayExpense,
      netProfit: roundTwo(dayIncome - dayExpense),
    });
  }

  const totalIncome = roundTwo(totalOnlineRevenue + totalManualIncome);
  const netProfit = roundTwo(totalIncome - totalExpense);
  const profitMarginPercent =
    totalIncome > 0 ? Math.round((netProfit / totalIncome) * 1000) / 10 : 0;

  const soldByMenuId = new Map(
    menuSoldRows.map((row) => [
      Number(row.menu_item_id),
      {
        soldQuantity: Number(row.sold_quantity) || 0,
        soldSales: Number(row.sold_sales) || 0,
      },
    ])
  );

  let estimatedMenuCostTotal = 0;
  let estimatedMenuProfitTotal = 0;
  let totalMenuItemsSold = 0;

  const menuCosts = menuRows.map((row) => {
    const id = Number(row.id);
    const price = Number(row.price) || 0;
    const costPrice = Number(row.cost_price) || 0;
    const profitPerUnit = roundTwo(price - costPrice);
    const sold = soldByMenuId.get(id) || { soldQuantity: 0, soldSales: 0 };
    const totalProfit = roundTwo(profitPerUnit * sold.soldQuantity);
    const totalMenuCost = roundTwo(costPrice * sold.soldQuantity);

    totalMenuItemsSold += sold.soldQuantity;
    estimatedMenuCostTotal = roundTwo(estimatedMenuCostTotal + totalMenuCost);
    estimatedMenuProfitTotal = roundTwo(estimatedMenuProfitTotal + totalProfit);

    return {
      id,
      name: row.name,
      categoryName: row.category_name || "",
      imageUrl: row.image_url || "",
      isAvailable: Boolean(row.is_available),
      price,
      costPrice,
      profitPerUnit,
      marginPercent:
        price > 0 ? Math.round((profitPerUnit / price) * 1000) / 10 : 0,
      soldQuantity: sold.soldQuantity,
      soldSales: sold.soldSales,
      totalProfit,
    };
  });

  return {
    range,
    categories: {
      income: INCOME_CATEGORIES,
      expense: EXPENSE_CATEGORIES,
    },
    summary: {
      onlineRevenue: totalOnlineRevenue,
      onlineOrderCount: totalOnlineOrders,
      manualIncome: totalManualIncome,
      totalIncome,
      totalExpense,
      netProfit,
      profitMarginPercent,
      ingredientExpense,
      totalMenuItemsSold,
      estimatedMenuCostTotal,
      estimatedMenuProfitTotal,
    },
    dailyChart,
    transactions: transactionRows.map(mapTransaction),
    menuCosts,
  };
}

async function createTransaction(input) {
  const title = String(input.title || "").trim();
  const category = String(input.category || "").trim();
  const amount = roundTwo(input.amount);

  if (!title) {
    throw createHttpError("กรุณากรอกรายละเอียดรายการ", 400);
  }
  if (!category) {
    throw createHttpError("กรุณาเลือกหมวดหมู่", 400);
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    throw createHttpError("จำนวนเงินต้องมากกว่า 0 บาท", 400);
  }

  const created = await adminFinanceRepository.createTransaction({
    transactionDate: input.transactionDate,
    type: input.type,
    category,
    title,
    amount,
  });

  return mapTransaction(created);
}

async function deleteTransaction(transactionId) {
  const numericId = Number(transactionId);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    throw createHttpError("รหัสรายการไม่ถูกต้อง", 400);
  }

  const deleted = await adminFinanceRepository.deleteTransactionById(numericId);
  if (!deleted) {
    throw createHttpError("ไม่พบรายการที่ต้องการลบ", 404);
  }

  return { id: Number(deleted.id) };
}

async function updateMenuCostPrice({ menuItemId, costPrice }) {
  const numericMenuId = Number(menuItemId);
  const normalizedCost = roundTwo(costPrice);

  if (!Number.isInteger(numericMenuId) || numericMenuId <= 0) {
    throw createHttpError("รหัสเมนูไม่ถูกต้อง", 400);
  }
  if (!Number.isFinite(normalizedCost) || normalizedCost < 0) {
    throw createHttpError("ต้นทุนต่อชิ้นต้องไม่ติดลบ", 400);
  }

  const updated = await adminFinanceRepository.updateMenuCostPrice(
    numericMenuId,
    normalizedCost
  );
  if (!updated) {
    throw createHttpError("ไม่พบเมนูที่ต้องการอัปเดตต้นทุน", 404);
  }

  const price = Number(updated.price) || 0;
  const cost = Number(updated.cost_price) || 0;

  return {
    id: Number(updated.id),
    name: updated.name,
    price,
    costPrice: cost,
    profitPerUnit: roundTwo(price - cost),
  };
}

module.exports = {
  INCOME_CATEGORIES,
  EXPENSE_CATEGORIES,
  getFinanceOverview,
  createTransaction,
  deleteTransaction,
  updateMenuCostPrice,
};
