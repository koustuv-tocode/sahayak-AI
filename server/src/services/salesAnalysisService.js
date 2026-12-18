function getIsoWeekLabel(dateStr) {
  if (!dateStr) return 'Undated';
  const dt = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return dateStr;
  const startOfWeek = new Date(dt);
  const day = dt.getDay();
  const diff = dt.getDate() - day + (day === 0 ? -6 : 1);
  startOfWeek.setDate(diff);
  return `Wk ${startOfWeek.toISOString().slice(5, 10)}`;
}

function getMonthKey(dateStr) {
  if (!dateStr || dateStr.length < 7) return 'Undated';
  return dateStr.slice(0, 7);
}

function getMonthLabel(dateStr) {
  if (!dateStr || dateStr.length < 7) return 'Undated';
  const dt = new Date(`${dateStr.slice(0, 7)}-01T00:00:00`);
  if (Number.isNaN(dt.getTime())) return dateStr.slice(0, 7);
  return dt.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

function round2(n) {
  return Number((Number(n) || 0).toFixed(2));
}

export function analyzeSalesRecords(records = [], filters = {}) {
  const {
    store = 'ALL',
    category = 'ALL',
    product = 'ALL',
    startDate = '',
    endDate = '',
  } = filters || {};

  const filteredRecords = (records || []).filter((r) => {
    if (store && store !== 'ALL' && r.store !== store) return false;
    if (category && category !== 'ALL' && (r.category || 'General Retail') !== category) return false;
    if (product && product !== 'ALL' && r.item !== product) return false;
    if (startDate && r.date && r.date < startDate) return false;
    if (endDate && r.date && r.date > endDate) return false;
    return true;
  });

  if (!filteredRecords.length) {
    return {
      kpis: {
        totalUnitsSold: 0,
        totalSold: 0,
        totalRevenue: 0,
        totalPurchaseCost: null,
        grossProfit: null,
        totalProfit: null,
        profitMarginPct: null,
        avgMarginPct: null,
        avgSellingPrice: 0,
        avgOrderValue: null,
        aovType: 'unavailable',
        totalProducts: 0,
        uniqueProducts: 0,
        availableStock: null,
        unsoldProducts: null,
        storeCount: 0,
        hasCostData: false,
        hasStockData: false,
        hasDateData: false,
        dateRange: { min: '', max: '' },
      },
      performance: {
        bestSellingProduct: null,
        worstSellingProduct: null,
        highestRevenueProduct: null,
        highestProfitProduct: null,
        zeroSalesProducts: [],
        decliningSalesProducts: [],
        mostPopularCategory: null,
        lossGeneratingProducts: [],
      },
      inventory: {
        hasStockData: false,
        currentAvailableStock: null,
        unsoldInventoryUnits: null,
        lowStockProducts: [],
        unsoldProductsList: [],
        fastMovingProducts: [],
        slowMovingProducts: [],
        restockRecommendations: [],
        restockAssumptions: null,
        statusBreakdown: [],
      },
      products: [],
      top10BestSelling: [],
      top10RevenueProducts: [],
      top10ProfitProducts: [],
      bottom10SlowMoving: [],
      bestSellingProducts: [],
      lowPerformingProducts: [],
      unsoldItems: [],
      restockRecommendations: [],
      categories: [],
      stores: [],
      priceComparison: [],
      dailyTrends: [],
      weeklyTrends: [],
      monthlyTrends: [],
      periodComparison: null,
      recentTransactions: [],
      insights: [],
    };
  }

  let totalRevenue = 0;
  let totalUnitsSold = 0;
  let totalPurchaseCost = 0;
  let costCoveredRevenue = 0;
  let hasAnyCostData = false;
  let hasAnyStockData = false;
  let hasAnyDateData = false;
  let priceUnitsWeighted = 0;

  const storeSet = new Set();
  const orderTotals = new Map();
  const latestStockByStoreProduct = new Map();
  const productMap = new Map();
  const categoryMap = new Map();
  const storeMap = new Map();
  const dailyMap = new Map();
  const weeklyMap = new Map();
  const monthlyMap = new Map();
  const allDates = [];

  for (const row of filteredRecords) {
    const itemKey = String(row.item || '').trim();
    if (!itemKey) continue;
    const storeKey = String(row.store || 'Default Store').trim();
    const catKey = String(row.category || 'General Retail').trim();
    const dateKey = String(row.date || '').trim();

    storeSet.add(storeKey);
    if (dateKey) {
      hasAnyDateData = true;
      allDates.push(dateKey);
    }

    const sold = Number(row.sold || 0);
    const sellingPrice = Number(row.sellingPrice || 0);
    const revenue =
      row.revenue !== undefined && row.revenue !== null
        ? Number(row.revenue)
        : round2(sellingPrice * sold);

    totalUnitsSold += sold;
    totalRevenue += revenue;
    if (sold > 0) {
      priceUnitsWeighted += sellingPrice * sold;
    }

    // Track cost & profit ONLY when valid cost data exists on this row
    const rowHasCost =
      Boolean(row.hasCostData) ||
      (row.purchasePrice !== null && row.purchasePrice !== undefined && Number.isFinite(Number(row.purchasePrice))) ||
      (row.profit !== null && row.profit !== undefined && Number.isFinite(Number(row.profit)));

    let rowCost = null;
    let rowProfit = null;
    if (rowHasCost) {
      hasAnyCostData = true;
      if (row.purchaseCost !== null && row.purchaseCost !== undefined && Number.isFinite(Number(row.purchaseCost))) {
        rowCost = Number(row.purchaseCost);
      } else if (row.purchasePrice !== null && row.purchasePrice !== undefined && Number.isFinite(Number(row.purchasePrice))) {
        rowCost = round2(Number(row.purchasePrice) * sold);
      } else if (row.profit !== null && row.profit !== undefined) {
        rowCost = round2(revenue - Number(row.profit));
      }
      rowProfit =
        row.profit !== null && row.profit !== undefined && Number.isFinite(Number(row.profit))
          ? Number(row.profit)
          : round2(revenue - (rowCost || 0));

      totalPurchaseCost += rowCost || 0;
      costCoveredRevenue += revenue;
    }

    // Order-level tracking for AOV
    if (row.orderId) {
      const oid = String(row.orderId).trim();
      orderTotals.set(oid, (orderTotals.get(oid) || 0) + revenue);
    }

    // Stock tracking ONLY when stock data exists
    const rowHasStock =
      Boolean(row.hasStock) ||
      (row.stock !== null && row.stock !== undefined && Number.isFinite(Number(row.stock))) ||
      (row.unsold !== null && row.unsold !== undefined && Number.isFinite(Number(row.unsold)));

    if (rowHasStock) {
      hasAnyStockData = true;
      const spKey = `${storeKey}::${itemKey.toLowerCase()}`;
      const existingSnap = latestStockByStoreProduct.get(spKey);
      const rowStockVal =
        row.stock !== null && row.stock !== undefined
          ? Number(row.stock)
          : Number(row.unsold || 0);
      const rowUnsoldVal =
        row.unsold !== null && row.unsold !== undefined
          ? Number(row.unsold)
          : rowStockVal;

      if (!existingSnap || (dateKey && dateKey >= existingSnap.date)) {
        latestStockByStoreProduct.set(spKey, {
          store: storeKey,
          item: itemKey,
          sku: row.sku || '',
          category: catKey,
          date: dateKey,
          stock: Math.max(0, rowStockVal),
          unsold: Math.max(0, rowUnsoldVal),
        });
      }
    }

    // Product aggregation
    if (!productMap.has(itemKey)) {
      productMap.set(itemKey, {
        item: itemKey,
        sku: row.sku || '',
        category: catKey,
        normalizedKey: row.normalizedKey || itemKey.toLowerCase(),
        unitSize: row.unitSize || '',
        sold: 0,
        revenue: 0,
        costCoveredRevenue: 0,
        purchaseCost: 0,
        profit: 0,
        hasCostData: false,
        priceSum: 0,
        purchaseSum: 0,
        costRowCount: 0,
        rowCount: 0,
        dateSales: new Map(),
        storeBreakdown: new Map(),
      });
    }
    const p = productMap.get(itemKey);
    p.sold += sold;
    p.revenue += revenue;
    p.priceSum += sellingPrice;
    p.rowCount += 1;
    if (dateKey) {
      p.dateSales.set(dateKey, (p.dateSales.get(dateKey) || 0) + sold);
    }
    if (rowHasCost) {
      p.hasCostData = true;
      p.costCoveredRevenue += revenue;
      p.purchaseCost += rowCost || 0;
      p.profit += rowProfit || 0;
      if (row.purchasePrice !== null && row.purchasePrice !== undefined) {
        p.purchaseSum += Number(row.purchasePrice);
        p.costRowCount += 1;
      }
    }

    if (!p.storeBreakdown.has(storeKey)) {
      p.storeBreakdown.set(storeKey, {
        store: storeKey,
        sellingPrice,
        purchasePrice: row.purchasePrice ?? null,
        sold: 0,
        revenue: 0,
        purchaseCost: 0,
        profit: 0,
        hasCostData: false,
        stock: null,
        unsold: null,
        hasStock: false,
        latestDate: dateKey,
      });
    }
    const sb = p.storeBreakdown.get(storeKey);
    sb.sold += sold;
    sb.revenue += revenue;
    if (rowHasCost) {
      sb.hasCostData = true;
      sb.purchaseCost += rowCost || 0;
      sb.profit += rowProfit || 0;
    }
    if (!sb.latestDate || dateKey >= sb.latestDate) {
      sb.sellingPrice = sellingPrice;
      if (row.purchasePrice !== null && row.purchasePrice !== undefined) {
        sb.purchasePrice = Number(row.purchasePrice);
      }
      if (rowHasStock) {
        sb.hasStock = true;
        sb.stock = row.stock !== null && row.stock !== undefined ? Number(row.stock) : Number(row.unsold || 0);
        sb.unsold = row.unsold !== null && row.unsold !== undefined ? Number(row.unsold) : sb.stock;
      }
      sb.latestDate = dateKey;
    }

    // Category aggregation
    if (!categoryMap.has(catKey)) {
      categoryMap.set(catKey, {
        category: catKey,
        revenue: 0,
        costCoveredRevenue: 0,
        purchaseCost: 0,
        profit: 0,
        hasCostData: false,
        sold: 0,
        productSet: new Set(),
      });
    }
    const c = categoryMap.get(catKey);
    c.revenue += revenue;
    c.sold += sold;
    c.productSet.add(itemKey);
    if (rowHasCost) {
      c.hasCostData = true;
      c.costCoveredRevenue += revenue;
      c.purchaseCost += rowCost || 0;
      c.profit += rowProfit || 0;
    }

    // Store aggregation
    if (!storeMap.has(storeKey)) {
      storeMap.set(storeKey, {
        store: storeKey,
        revenue: 0,
        costCoveredRevenue: 0,
        purchaseCost: 0,
        profit: 0,
        hasCostData: false,
        sold: 0,
        productSet: new Set(),
        transactionCount: 0,
      });
    }
    const s = storeMap.get(storeKey);
    s.revenue += revenue;
    s.sold += sold;
    s.productSet.add(itemKey);
    s.transactionCount += 1;
    if (rowHasCost) {
      s.hasCostData = true;
      s.costCoveredRevenue += revenue;
      s.purchaseCost += rowCost || 0;
      s.profit += rowProfit || 0;
    }

    // Time series aggregations (only real dates for trends, fallback 'Undated')
    const trendDate = dateKey || 'Undated';
    if (!dailyMap.has(trendDate)) {
      dailyMap.set(trendDate, {
        label: trendDate,
        date: trendDate,
        revenue: 0,
        purchaseCost: 0,
        profit: 0,
        sold: 0,
      });
    }
    const dEntry = dailyMap.get(trendDate);
    dEntry.revenue += revenue;
    dEntry.sold += sold;
    if (rowHasCost) {
      dEntry.purchaseCost += rowCost || 0;
      dEntry.profit += rowProfit || 0;
    }

    const weekKey = getIsoWeekLabel(trendDate);
    if (!weeklyMap.has(weekKey)) {
      weeklyMap.set(weekKey, {
        label: weekKey,
        sortKey: trendDate,
        revenue: 0,
        purchaseCost: 0,
        profit: 0,
        sold: 0,
      });
    }
    const wEntry = weeklyMap.get(weekKey);
    wEntry.revenue += revenue;
    wEntry.sold += sold;
    if (rowHasCost) {
      wEntry.purchaseCost += rowCost || 0;
      wEntry.profit += rowProfit || 0;
    }

    const mSortKey = getMonthKey(trendDate);
    const mLabel = getMonthLabel(trendDate);
    if (!monthlyMap.has(mSortKey)) {
      monthlyMap.set(mSortKey, {
        label: mLabel,
        sortKey: mSortKey,
        revenue: 0,
        purchaseCost: 0,
        profit: 0,
        sold: 0,
      });
    }
    const mEntry = monthlyMap.get(mSortKey);
    mEntry.revenue += revenue;
    mEntry.sold += sold;
    if (rowHasCost) {
      mEntry.purchaseCost += rowCost || 0;
      mEntry.profit += rowProfit || 0;
    }
  }

  // Date span for restock velocity & declining sales
  allDates.sort();
  const minDate = allDates[0] || '';
  const maxDate = allDates[allDates.length - 1] || '';
  let observedDaysSpan = 1;
  if (minDate && maxDate) {
    const ms = new Date(`${maxDate}T00:00:00`).getTime() - new Date(`${minDate}T00:00:00`).getTime();
    if (Number.isFinite(ms) && ms >= 0) {
      observedDaysSpan = Math.max(1, Math.round(ms / 86400000) + 1);
    }
  }

  const uniqueDates = Array.from(new Set(allDates)).sort();
  const midDateIdx = Math.floor(uniqueDates.length / 2);
  const firstHalfDates = new Set(uniqueDates.slice(0, midDateIdx));
  const secondHalfDates = new Set(uniqueDates.slice(midDateIdx));

  // Totals across latest stock snapshots
  let currentAvailableStock = hasAnyStockData ? 0 : null;
  let unsoldInventoryUnits = hasAnyStockData ? 0 : null;
  if (hasAnyStockData) {
    for (const snap of latestStockByStoreProduct.values()) {
      currentAvailableStock += snap.stock;
      unsoldInventoryUnits += snap.unsold;
    }
  }

  const products = Array.from(productMap.values())
    .map((p) => {
      const storeRows = Array.from(p.storeBreakdown.values());
      const prodHasStock = storeRows.some((sr) => sr.hasStock);
      const availableStock = prodHasStock
        ? storeRows.reduce((acc, s) => acc + (s.stock || 0), 0)
        : null;
      const unsold = prodHasStock
        ? storeRows.reduce((acc, s) => acc + (s.unsold || 0), 0)
        : null;

      const avgSellingPrice =
        p.sold > 0
          ? round2(p.revenue / p.sold)
          : p.rowCount > 0
          ? round2(p.priceSum / p.rowCount)
          : 0;
      const avgPurchasePrice =
        p.hasCostData && p.costRowCount > 0
          ? round2(p.purchaseSum / p.costRowCount)
          : p.hasCostData && p.sold > 0
          ? round2(p.purchaseCost / p.sold)
          : null;

      const marginPct =
        p.hasCostData && p.costCoveredRevenue > 0
          ? Number(((p.profit / p.costCoveredRevenue) * 100).toFixed(1))
          : null;

      // Declining sales check across halves of observed date range
      let firstHalfSold = 0;
      let secondHalfSold = 0;
      let trendChangePct = null;
      if (uniqueDates.length >= 4) {
        for (const [d, qty] of p.dateSales.entries()) {
          if (firstHalfDates.has(d)) firstHalfSold += qty;
          else if (secondHalfDates.has(d)) secondHalfSold += qty;
        }
        if (firstHalfSold > 0) {
          trendChangePct = Number((((secondHalfSold - firstHalfSold) / firstHalfSold) * 100).toFixed(1));
        }
      }

      const sortedByPrice = [...storeRows].sort((a, b) => a.sellingPrice - b.sellingPrice);
      const lowestPriceStore = sortedByPrice[0] || null;
      const highestPriceStore = sortedByPrice[sortedByPrice.length - 1] || null;

      const dailyVelocity = p.sold / observedDaysSpan;
      const targetCoverageDays = 14;
      const targetStockQty = Math.ceil(dailyVelocity * targetCoverageDays);
      const suggestedRestockQty =
        prodHasStock && p.sold > 0
          ? Math.max(0, targetStockQty - (availableStock || 0))
          : 0;

      return {
        item: p.item,
        sku: p.sku,
        category: p.category,
        normalizedKey: p.normalizedKey,
        unitSize: p.unitSize,
        sold: p.sold,
        unsold,
        availableStock,
        hasStock: prodHasStock,
        revenue: round2(p.revenue),
        purchaseCost: p.hasCostData ? round2(p.purchaseCost) : null,
        profit: p.hasCostData ? round2(p.profit) : null,
        hasCostData: p.hasCostData,
        avgSellingPrice,
        avgPurchasePrice,
        marginPct,
        dailyVelocity: Number(dailyVelocity.toFixed(2)),
        suggestedRestockQty,
        firstHalfSold,
        secondHalfSold,
        trendChangePct,
        storeCount: storeRows.length,
        stores: storeRows,
        lowestPriceStore,
        highestPriceStore,
      };
    })
    .sort((a, b) => b.revenue - a.revenue);

  const top10BestSelling = [...products]
    .filter((p) => p.sold > 0)
    .sort((a, b) => b.sold - a.sold)
    .slice(0, 10);

  const top10RevenueProducts = [...products]
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10);

  const top10ProfitProducts = hasAnyCostData
    ? [...products]
        .filter((p) => p.hasCostData)
        .sort((a, b) => (b.profit ?? 0) - (a.profit ?? 0))
        .slice(0, 10)
    : [];

  const bottom10SlowMoving = [...products]
    .sort((a, b) => a.sold - b.sold || (b.unsold || 0) - (a.unsold || 0))
    .slice(0, 10);

  const zeroSalesProducts = products.filter((p) => p.sold === 0);
  const decliningSalesProducts = products
    .filter((p) => p.trendChangePct !== null && p.trendChangePct <= -15)
    .sort((a, b) => a.trendChangePct - b.trendChangePct);

  const lossGeneratingProducts = hasAnyCostData
    ? products.filter((p) => p.hasCostData && p.profit < 0).sort((a, b) => a.profit - b.profit)
    : [];

  const bestSellingProduct = top10BestSelling[0] || products[0] || null;
  const activeSoldProducts = products.filter((p) => p.sold > 0).sort((a, b) => a.sold - b.sold);
  const worstSellingProduct = zeroSalesProducts[0] || activeSoldProducts[0] || null;
  const highestRevenueProduct = products[0] || null;
  const highestProfitProduct = hasAnyCostData
    ? [...products].filter((p) => p.hasCostData).sort((a, b) => b.profit - a.profit)[0] || null
    : null;

  // Inventory breakdowns
  const lowStockProducts = hasAnyStockData
    ? products
        .filter((p) => p.hasStock && p.sold > 0 && (p.availableStock <= 20 || p.availableStock < p.sold * 0.35))
        .sort((a, b) => (a.availableStock ?? 0) - (b.availableStock ?? 0) || b.sold - a.sold)
    : [];

  const restockRecommendations = hasAnyStockData
    ? products
        .filter(
          (p) =>
            p.hasStock &&
            p.sold > 0 &&
            (p.suggestedRestockQty > 0 || p.availableStock <= 20 || p.availableStock < p.sold * 0.35)
        )
        .map((p) => ({
          ...p,
          suggestedRestockQty: Math.max(p.suggestedRestockQty, Math.max(10, Math.ceil(p.sold * 0.5) - (p.availableStock || 0))),
        }))
        .sort((a, b) => (a.availableStock ?? 0) - (b.availableStock ?? 0) || b.sold - a.sold)
        .slice(0, 10)
    : [];

  const unsoldProductsList = hasAnyStockData
    ? products.filter((p) => p.sold === 0 || (p.unsold !== null && p.unsold > p.sold * 1.5))
    : zeroSalesProducts;

  const avgSoldPerProduct = products.length > 0 ? totalUnitsSold / products.length : 0;
  const fastMovingProducts = products.filter((p) => p.sold >= Math.max(1, avgSoldPerProduct)).sort((a, b) => b.sold - a.sold);
  const slowMovingProducts = products.filter((p) => p.sold < Math.max(1, avgSoldPerProduct * 0.5)).sort((a, b) => a.sold - b.sold);

  const inventoryStatusBreakdown = hasAnyStockData
    ? [
        {
          status: 'Healthy Stock',
          count: products.filter(
            (p) => p.hasStock && p.sold > 0 && (p.availableStock || 0) > 20 && (p.unsold || 0) <= p.sold * 1.5
          ).length,
          units: products
            .filter(
              (p) => p.hasStock && p.sold > 0 && (p.availableStock || 0) > 20 && (p.unsold || 0) <= p.sold * 1.5
            )
            .reduce((acc, p) => acc + (p.availableStock || 0), 0),
        },
        {
          status: 'Low Stock (Restock)',
          count: lowStockProducts.length,
          units: lowStockProducts.reduce((acc, p) => acc + (p.availableStock || 0), 0),
        },
        {
          status: 'Slow / Excess Unsold',
          count: products.filter((p) => p.hasStock && p.sold > 0 && (p.unsold || 0) > p.sold * 1.5).length,
          units: products
            .filter((p) => p.hasStock && p.sold > 0 && (p.unsold || 0) > p.sold * 1.5)
            .reduce((acc, p) => acc + (p.availableStock || 0), 0),
        },
        {
          status: 'Zero Sales Stock',
          count: zeroSalesProducts.length,
          units: zeroSalesProducts.reduce((acc, p) => acc + (p.availableStock || 0), 0),
        },
      ]
    : [];

  const categories = Array.from(categoryMap.values())
    .map((c) => ({
      category: c.category,
      revenue: round2(c.revenue),
      purchaseCost: c.hasCostData ? round2(c.purchaseCost) : null,
      profit: c.hasCostData ? round2(c.profit) : null,
      hasCostData: c.hasCostData,
      sold: c.sold,
      productCount: c.productSet.size,
      marginPct:
        c.hasCostData && c.costCoveredRevenue > 0
          ? Number(((c.profit / c.costCoveredRevenue) * 100).toFixed(1))
          : null,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const mostPopularCategory = [...categories].sort((a, b) => b.sold - a.sold)[0] || categories[0] || null;

  const stores = Array.from(storeMap.values())
    .map((s) => {
      let storeStock = hasAnyStockData ? 0 : null;
      let storeUnsold = hasAnyStockData ? 0 : null;
      if (hasAnyStockData) {
        for (const snap of latestStockByStoreProduct.values()) {
          if (snap.store === s.store) {
            storeStock += snap.stock;
            storeUnsold += snap.unsold;
          }
        }
      }
      return {
        store: s.store,
        revenue: round2(s.revenue),
        purchaseCost: s.hasCostData ? round2(s.purchaseCost) : null,
        profit: s.hasCostData ? round2(s.profit) : null,
        hasCostData: s.hasCostData,
        sold: s.sold,
        productCount: s.productSet.size,
        transactionCount: s.transactionCount,
        availableStock: storeStock,
        unsoldProducts: storeUnsold,
        marginPct:
          s.hasCostData && s.costCoveredRevenue > 0
            ? Number(((s.profit / s.costCoveredRevenue) * 100).toFixed(1))
            : null,
      };
    })
    .sort((a, b) => b.revenue - a.revenue);

  // Match products safely across stores by normalized product identity AND unit/package size
  const comparisonMap = new Map();
  for (const p of products) {
    const unitKey = String(p.unitSize || '').toLowerCase().trim();
    const baseKey = String(p.normalizedKey || p.item || '').toLowerCase().trim();
    const compKey = unitKey && !baseKey.includes(`::${unitKey}`) ? `${baseKey}::${unitKey}` : baseKey;
    if (!comparisonMap.has(compKey)) {
      comparisonMap.set(compKey, {
        item: p.item,
        sku: p.sku,
        category: p.category,
        unitSize: p.unitSize || '',
        comparisonKey: compKey,
        storeRows: [],
      });
    }
    const entry = comparisonMap.get(compKey);
    for (const sr of p.stores) {
      entry.storeRows.push({ ...sr, productName: p.item });
    }
  }

  const priceComparison = Array.from(comparisonMap.values())
    .map((entry) => {
      const sorted = [...entry.storeRows].sort((a, b) => a.sellingPrice - b.sellingPrice);
      const lowest = sorted[0] || null;
      const highest = sorted[sorted.length - 1] || null;
      const spread =
        lowest && highest ? round2(highest.sellingPrice - lowest.sellingPrice) : 0;
      return {
        item: entry.item,
        sku: entry.sku,
        category: entry.category,
        unitSize: entry.unitSize,
        comparisonKey: entry.comparisonKey,
        comparableStoreCount: new Set(entry.storeRows.map((r) => r.store)).size,
        lowestStore: lowest?.store || '—',
        lowestPrice: lowest?.sellingPrice || 0,
        highestStore: highest?.store || '—',
        highestPrice: highest?.sellingPrice || 0,
        spread,
        stores: entry.storeRows,
      };
    })
    .sort((a, b) => b.spread - a.spread || b.lowestPrice - a.lowestPrice);

  const dailyTrends = Array.from(dailyMap.values())
    .filter((d) => d.date !== 'Undated')
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => ({
      ...d,
      revenue: round2(d.revenue),
      purchaseCost: hasAnyCostData ? round2(d.purchaseCost) : null,
      profit: hasAnyCostData ? round2(d.profit) : null,
    }));

  const weeklyTrends = Array.from(weeklyMap.values())
    .filter((w) => w.label !== 'Undated')
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
    .map((d) => ({
      ...d,
      revenue: round2(d.revenue),
      purchaseCost: hasAnyCostData ? round2(d.purchaseCost) : null,
      profit: hasAnyCostData ? round2(d.profit) : null,
    }));

  const monthlyTrends = Array.from(monthlyMap.values())
    .filter((m) => m.sortKey !== 'Undated')
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey))
    .map((d) => ({
      ...d,
      revenue: round2(d.revenue),
      purchaseCost: hasAnyCostData ? round2(d.purchaseCost) : null,
      profit: hasAnyCostData ? round2(d.profit) : null,
    }));

  // Period comparison (Last 2 months if available, else second half vs first half of daily trends)
  let periodComparison = null;
  if (monthlyTrends.length >= 2) {
    const prev = monthlyTrends[monthlyTrends.length - 2];
    const curr = monthlyTrends[monthlyTrends.length - 1];
    const revChangePct = prev.revenue > 0 ? Number((((curr.revenue - prev.revenue) / prev.revenue) * 100).toFixed(1)) : null;
    const profitChangePct =
      hasAnyCostData && prev.profit && prev.profit !== 0
        ? Number((((curr.profit - prev.profit) / Math.abs(prev.profit)) * 100).toFixed(1))
        : null;
    periodComparison = {
      basis: 'monthly',
      previousLabel: prev.label,
      currentLabel: curr.label,
      previousRevenue: prev.revenue,
      currentRevenue: curr.revenue,
      previousProfit: prev.profit,
      currentProfit: curr.profit,
      previousSold: prev.sold,
      currentSold: curr.sold,
      revenueChangePct: revChangePct,
      profitChangePct,
    };
  } else if (dailyTrends.length >= 4) {
    const mid = Math.floor(dailyTrends.length / 2);
    const first = dailyTrends.slice(0, mid);
    const second = dailyTrends.slice(mid);
    const prevRev = round2(first.reduce((a, b) => a + b.revenue, 0));
    const currRev = round2(second.reduce((a, b) => a + b.revenue, 0));
    const prevProf = hasAnyCostData ? round2(first.reduce((a, b) => a + (b.profit || 0), 0)) : null;
    const currProf = hasAnyCostData ? round2(second.reduce((a, b) => a + (b.profit || 0), 0)) : null;
    const prevSold = first.reduce((a, b) => a + b.sold, 0);
    const currSold = second.reduce((a, b) => a + b.sold, 0);
    periodComparison = {
      basis: 'half-period',
      previousLabel: `${first[0].date} to ${first[first.length - 1].date}`,
      currentLabel: `${second[0].date} to ${second[second.length - 1].date}`,
      previousRevenue: prevRev,
      currentRevenue: currRev,
      previousProfit: prevProf,
      currentProfit: currProf,
      previousSold: prevSold,
      currentSold: currSold,
      revenueChangePct: prevRev > 0 ? Number((((currRev - prevRev) / prevRev) * 100).toFixed(1)) : null,
      profitChangePct:
        hasAnyCostData && prevProf && prevProf !== 0
          ? Number((((currProf - prevProf) / Math.abs(prevProf)) * 100).toFixed(1))
          : null,
    };
  }

  // Profit & margin are computed strictly over rows that actually supply cost/profit data
  const finalGrossProfit = hasAnyCostData ? round2(costCoveredRevenue - totalPurchaseCost) : null;
  const finalPurchaseCost = hasAnyCostData ? round2(totalPurchaseCost) : null;
  const partialCostData = hasAnyCostData && costCoveredRevenue < totalRevenue - 0.01;
  const finalMarginPct =
    hasAnyCostData && costCoveredRevenue > 0
      ? Number(((finalGrossProfit / costCoveredRevenue) * 100).toFixed(1))
      : null;

  const avgSellingPrice = totalUnitsSold > 0 ? round2(priceUnitsWeighted / totalUnitsSold) : 0;
  let avgOrderValue = null;
  let aovType = 'unavailable';
  let transactionCount = null;
  if (orderTotals.size > 0) {
    const sumOrders = Array.from(orderTotals.values()).reduce((a, b) => a + b, 0);
    avgOrderValue = round2(sumOrders / orderTotals.size);
    aovType = 'order';
    transactionCount = orderTotals.size;
  } else if (hasAnyDateData && filteredRecords.length > 0) {
    avgOrderValue = round2(totalRevenue / filteredRecords.length);
    aovType = 'transaction';
    transactionCount = filteredRecords.length;
  }

  const restockAssumptions = hasAnyStockData
    ? {
        targetCoverageDays: 14,
        observedDaysSpan,
        formula: 'Suggested Restock = max(0, ceil(Daily Sales Velocity × 14 days) − Current Stock)',
      }
    : null;

  const result = {
    kpis: {
      totalUnitsSold,
      totalSold: totalUnitsSold,
      totalRevenue: round2(totalRevenue),
      totalPurchaseCost: finalPurchaseCost,
      grossProfit: finalGrossProfit,
      totalProfit: finalGrossProfit,
      profitMarginPct: finalMarginPct,
      avgMarginPct: finalMarginPct,
      avgSellingPrice,
      avgOrderValue,
      aovType,
      transactionCount,
      totalProducts: filteredRecords.length,
      uniqueProducts: products.length,
      availableStock: currentAvailableStock,
      unsoldProducts: unsoldInventoryUnits,
      storeCount: storeSet.size,
      hasCostData: hasAnyCostData,
      partialCostData,
      hasStockData: hasAnyStockData,
      hasDateData: hasAnyDateData,
      dateRange: { min: minDate, max: maxDate },
    },
    performance: {
      bestSellingProduct,
      worstSellingProduct,
      highestRevenueProduct,
      highestProfitProduct,
      zeroSalesProducts,
      decliningSalesProducts,
      mostPopularCategory,
      lossGeneratingProducts,
    },
    inventory: {
      hasStockData: hasAnyStockData,
      currentAvailableStock,
      unsoldInventoryUnits,
      lowStockProducts,
      unsoldProductsList,
      fastMovingProducts,
      slowMovingProducts,
      restockRecommendations,
      restockAssumptions,
      statusBreakdown: inventoryStatusBreakdown,
    },
    products,
    top10BestSelling,
    top10RevenueProducts,
    top10ProfitProducts,
    bottom10SlowMoving,
    bestSellingProducts: top10BestSelling.slice(0, 6),
    lowPerformingProducts: bottom10SlowMoving.slice(0, 6),
    unsoldItems: unsoldProductsList,
    restockRecommendations,
    categories,
    stores,
    priceComparison,
    dailyTrends,
    weeklyTrends,
    monthlyTrends,
    periodComparison,
    recentTransactions: [...filteredRecords]
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.revenue - a.revenue)
      .slice(0, 25),
  };

  result.insights = generateStructuredInsights(result);
  return result;
}

export function generateStructuredInsights(analytics) {
  const insights = [];
  const { kpis, performance, inventory, categories, periodComparison } = analytics;

  if (!kpis || kpis.uniqueProducts === 0) return insights;

  if (performance.bestSellingProduct) {
    insights.push({
      id: 'fact-best-seller',
      type: 'fact',
      severity: 'positive',
      title: `Top-Selling Product: ${performance.bestSellingProduct.item}`,
      description: `Measured ${performance.bestSellingProduct.sold.toLocaleString()} units sold (${performance.bestSellingProduct.category}), generating $${performance.bestSellingProduct.revenue.toLocaleString()} in revenue.`,
      metricBadge: `${performance.bestSellingProduct.sold.toLocaleString()} units`,
    });
  }

  if (
    performance.highestRevenueProduct &&
    performance.highestRevenueProduct.item !== performance.bestSellingProduct?.item
  ) {
    insights.push({
      id: 'fact-top-revenue',
      type: 'fact',
      severity: 'positive',
      title: `Highest Revenue Generator: ${performance.highestRevenueProduct.item}`,
      description: `${performance.highestRevenueProduct.item} leads revenue at $${performance.highestRevenueProduct.revenue.toLocaleString()} across ${performance.highestRevenueProduct.sold.toLocaleString()} units sold.`,
      metricBadge: `$${performance.highestRevenueProduct.revenue.toLocaleString()}`,
    });
  }

  if (categories[0]) {
    const sharePct =
      kpis.totalRevenue > 0
        ? ((categories[0].revenue / kpis.totalRevenue) * 100).toFixed(1)
        : '0.0';
    insights.push({
      id: 'fact-top-category',
      type: 'fact',
      severity: 'info',
      title: `Leading Category: ${categories[0].category}`,
      description: `${categories[0].category} accounts for ${sharePct}% of total revenue ($${categories[0].revenue.toLocaleString()}) across ${categories[0].productCount} unique products.`,
      metricBadge: `${sharePct}% share`,
    });
  }

  if (!kpis.hasCostData) {
    insights.push({
      id: 'fact-missing-cost',
      type: 'fact',
      severity: 'warning',
      title: 'Purchase Price Missing — Profit Withheld',
      description:
        'Your uploaded dataset does not include Purchase Price or Cost values. To preserve accuracy, Gross Profit and Profit Margin are not estimated.',
      metricBadge: 'Data Warning',
    });
  } else if (periodComparison && periodComparison.profitChangePct !== null) {
    const up = periodComparison.profitChangePct >= 0;
    insights.push({
      id: 'fact-profit-trend',
      type: 'fact',
      severity: up ? 'positive' : 'warning',
      title: `Gross Profit ${up ? 'Increased' : 'Decreased'} by ${Math.abs(periodComparison.profitChangePct)}%`,
      description: `Comparing ${periodComparison.currentLabel} ($${Number(periodComparison.currentProfit || 0).toLocaleString()} profit) against ${periodComparison.previousLabel} ($${Number(periodComparison.previousProfit || 0).toLocaleString()} profit).`,
      metricBadge: `${up ? '+' : ''}${periodComparison.profitChangePct}%`,
    });
  }

  if (performance.lossGeneratingProducts.length > 0) {
    const worstLoss = performance.lossGeneratingProducts[0];
    insights.push({
      id: 'rec-loss-products',
      type: 'recommendation',
      severity: 'critical',
      title: `Reprice or Discontinue ${performance.lossGeneratingProducts.length} Loss-Making SKU(s)`,
      description: `${worstLoss.item} generated a net loss of $${Math.abs(worstLoss.profit).toLocaleString()} (Purchase Cost exceeded Selling Revenue). Review supplier pricing or raise selling price.`,
      metricBadge: `-$${Math.abs(worstLoss.profit).toLocaleString()}`,
    });
  }

  if (inventory.hasStockData && inventory.restockRecommendations.length > 0) {
    const topRestock = inventory.restockRecommendations[0];
    insights.push({
      id: 'rec-restock',
      type: 'recommendation',
      severity: 'warning',
      title: `Restock Priority: ${inventory.restockRecommendations.length} Fast-Moving Product(s)`,
      description: `${topRestock.item} has ${topRestock.availableStock} units left against ${topRestock.sold} units sold. Suggested reorder: +${topRestock.suggestedRestockQty} units (assuming 14-day stock coverage target).`,
      metricBadge: `+${topRestock.suggestedRestockQty} suggested`,
    });
  }

  if (performance.zeroSalesProducts.length > 0) {
    const zeroNames = performance.zeroSalesProducts.slice(0, 3).map((p) => p.item).join(', ');
    insights.push({
      id: 'rec-zero-sales',
      type: 'recommendation',
      severity: 'warning',
      title: `Dead Stock Alert: ${performance.zeroSalesProducts.length} Product(s) With Zero Sales`,
      description: `${zeroNames}${performance.zeroSalesProducts.length > 3 ? ' and others' : ''} recorded 0 units sold${inventory.hasStockData ? ` while holding ${performance.zeroSalesProducts.reduce((a, b) => a + (b.availableStock || 0), 0)} units in inventory` : ''}. Consider targeted markdowns or bundle promotions.`,
      metricBadge: `${performance.zeroSalesProducts.length} SKUs`,
    });
  }

  if (performance.decliningSalesProducts.length > 0) {
    const dec = performance.decliningSalesProducts[0];
    insights.push({
      id: 'rec-declining',
      type: 'recommendation',
      severity: 'info',
      title: `Monitor Declining Velocity on ${dec.item}`,
      description: `Unit sales for ${dec.item} dropped ${Math.abs(dec.trendChangePct)}% in the second half of the selected period (${dec.firstHalfSold} → ${dec.secondHalfSold} units). Audit pricing or visibility.`,
      metricBadge: `${dec.trendChangePct}%`,
    });
  }

  return insights;
}
