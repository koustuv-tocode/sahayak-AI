import {
  computeRetailAnalytics,
  formatCurrency,
  formatExactCurrency,
  formatNumber,
} from './analyticsEngine';
import { apiClient } from '../services/apiClient';

export const SUGGESTED_AI_QUESTIONS = [
  'What is my total revenue?',
  'Which product sold the most?',
  'Which product generated the highest profit?',
  'What are my top five products?',
  'Which products are not selling?',
  'Which category generates the most revenue?',
  'What is my average profit margin?',
  "Compare this month's sales with last month.",
  'Which products should I restock?',
  'Give me a complete summary of my business performance.',
];

export function buildCompactDatasetContext(records, analytics) {
  return {
    summary: analytics.kpis,
    categories: analytics.categories,
    stores: analytics.stores,
    topProductsByRevenue: analytics.products.slice(0, 15).map((p) => ({
      item: p.item,
      sku: p.sku,
      category: p.category,
      sold: p.sold,
      unsold: p.unsold,
      availableStock: p.availableStock,
      revenue: p.revenue,
      purchaseCost: p.purchaseCost,
      profit: p.profit,
      hasCostData: p.hasCostData,
      marginPct: p.marginPct,
      avgSellingPrice: p.avgSellingPrice,
      avgPurchasePrice: p.avgPurchasePrice,
      storePrices: p.stores.map((s) => ({
        store: s.store,
        sellingPrice: s.sellingPrice,
        sold: s.sold,
        stock: s.stock,
      })),
    })),
    topProductsByUnits: analytics.top10BestSelling.slice(0, 10).map((p) => ({
      item: p.item,
      category: p.category,
      sold: p.sold,
      revenue: p.revenue,
      profit: p.profit,
    })),
    zeroSalesProducts: analytics.performance.zeroSalesProducts.slice(0, 10).map((p) => ({
      item: p.item,
      category: p.category,
      sold: p.sold,
      availableStock: p.availableStock,
    })),
    unsoldOrSlowMoving: analytics.unsoldItems.slice(0, 10).map((p) => ({
      item: p.item,
      category: p.category,
      sold: p.sold,
      unsold: p.unsold,
      availableStock: p.availableStock,
    })),
    restockAlerts: analytics.restockRecommendations.slice(0, 10).map((p) => ({
      item: p.item,
      sold: p.sold,
      availableStock: p.availableStock,
      suggestedRestockQty: p.suggestedRestockQty,
    })),
    monthlyTrends: analytics.monthlyTrends,
    periodComparison: analytics.periodComparison,
    totalRecordCount: records.length,
  };
}

export function answerFromRetailData(question, records = [], filterOrStore = 'ALL') {
  const analytics = computeRetailAnalytics(records, filterOrStore);
  const {
    kpis,
    products,
    top10BestSelling,
    categories,
    stores,
    unsoldItems,
    restockRecommendations,
    priceComparison,
    performance,
    periodComparison,
  } = analytics;

  if (!records.length || kpis.uniqueProducts === 0) {
    return {
      answer:
        'There is currently no active retail data loaded. Please upload a `.xlsx`, `.xls`, or `.csv` spreadsheet or load the demo dataset so I can analyze your actual figures.',
      sourceMode: 'Grounded Data Engine',
      highlights: [],
    };
  }

  const q = question.toLowerCase().trim();

  // 10. Complete summary of business performance
  if (q.includes('complete summary') || q.includes('business performance') || q.includes('overall summary')) {
    const topRev = performance.highestRevenueProduct;
    const topSold = performance.bestSellingProduct;
    const topCat = categories[0];
    const profitLine = kpis.hasCostData
      ? `**Gross Profit:** ${formatExactCurrency(kpis.grossProfit)} (**${kpis.profitMarginPct}%** margin) on ${formatExactCurrency(kpis.totalPurchaseCost)} purchase cost.`
      : '**Gross Profit:** Unavailable — Purchase Price column was not provided.';
    const stockLine = kpis.hasStockData
      ? `**Inventory:** ${formatNumber(kpis.availableStock)} units in stock · ${restockRecommendations.length} restock alert(s) · ${performance.zeroSalesProducts.length} zero-sale product(s).`
      : '**Inventory:** Stock levels were not supplied in this dataset.';

    return {
      answer:
        `Here is your complete business performance summary:\n\n` +
        `• **Revenue & Volume:** **${formatExactCurrency(kpis.totalRevenue)}** total revenue from **${formatNumber(kpis.totalUnitsSold)}** units sold across **${formatNumber(kpis.uniqueProducts)}** unique products (Avg Selling Price: ${formatExactCurrency(kpis.avgSellingPrice)}).\n` +
        `• ${profitLine}\n` +
        (topSold ? `• **Most Sold Product:** **${topSold.item}** (${formatNumber(topSold.sold)} units).\n` : '') +
        (topRev ? `• **Highest Revenue Product:** **${topRev.item}** (${formatExactCurrency(topRev.revenue)}).\n` : '') +
        (topCat ? `• **Top Category:** **${topCat.category}** (${formatExactCurrency(topCat.revenue)}).\n` : '') +
        `• ${stockLine}`,
      sourceMode: 'Grounded Data Engine',
      highlights: [
        { label: 'Total Revenue', value: formatCurrency(kpis.totalRevenue) },
        { label: 'Gross Profit', value: kpis.hasCostData ? formatCurrency(kpis.grossProfit) : 'N/A' },
        { label: 'Units Sold', value: formatNumber(kpis.totalUnitsSold) },
      ],
    };
  }

  // 8. Compare this month's sales with last month
  if (q.includes('last month') || q.includes('this month') || (q.includes('compare') && q.includes('month'))) {
    if (!periodComparison || periodComparison.basis !== 'monthly') {
      const m = analytics.monthlyTrends;
      return {
        answer:
          m.length === 1
            ? `Your active dataset only contains **1 month** of dated records (**${m[0].label}**: ${formatExactCurrency(m[0].revenue)} revenue, ${formatNumber(m[0].sold)} units sold), so comparing this month against last month is not possible.`
            : 'Multi-month date records are unavailable in the active dataset, so a month-over-month comparison cannot be calculated.',
        sourceMode: 'Grounded Data Engine',
        highlights: m[0] ? [{ label: m[0].label, value: formatCurrency(m[0].revenue) }] : [],
      };
    }

    const diff = periodComparison.currentRevenue - periodComparison.previousRevenue;
    const pct = periodComparison.revenueChangePct ?? 0;
    return {
      answer:
        `Comparing **${periodComparison.currentLabel}** with **${periodComparison.previousLabel}**:\n\n` +
        `• **${periodComparison.currentLabel}:** ${formatExactCurrency(periodComparison.currentRevenue)} revenue · ${formatNumber(periodComparison.currentSold)} units sold` +
        (kpis.hasCostData ? ` · ${formatExactCurrency(periodComparison.currentProfit)} gross profit` : '') +
        `\n• **${periodComparison.previousLabel}:** ${formatExactCurrency(periodComparison.previousRevenue)} revenue · ${formatNumber(periodComparison.previousSold)} units sold` +
        (kpis.hasCostData ? ` · ${formatExactCurrency(periodComparison.previousProfit)} gross profit` : '') +
        `\n\n**Net Change:** Revenue is **${diff >= 0 ? 'up' : 'down'} ${Math.abs(pct)}%** (${diff >= 0 ? '+' : ''}${formatExactCurrency(diff)}).`,
      sourceMode: 'Grounded Data Engine',
      highlights: [
        { label: periodComparison.previousLabel, value: formatCurrency(periodComparison.previousRevenue) },
        { label: periodComparison.currentLabel, value: formatCurrency(periodComparison.currentRevenue) },
        { label: 'MoM Change', value: `${pct >= 0 ? '+' : ''}${pct}%` },
      ],
    };
  }

  // Compare two shops / stores
  if (q.includes('compare') && (q.includes('shop') || q.includes('store') || stores.length >= 2)) {
    const matchedStores = stores.filter((s) => q.includes(s.store.toLowerCase()));
    const pair = matchedStores.length >= 2 ? matchedStores.slice(0, 2) : stores.slice(0, 2);

    if (pair.length < 2) {
      return {
        answer: `Only one shop (**${stores[0]?.store}**) is present in the active dataset (${formatCurrency(stores[0]?.revenue)} revenue, ${formatNumber(stores[0]?.sold)} units sold). Upload a second store's spreadsheet to compare performance across shops.`,
        sourceMode: 'Grounded Data Engine',
        highlights: [],
      };
    }

    const [a, b] = pair;
    const leader = a.revenue >= b.revenue ? a : b;
    const revDiff = Math.abs(a.revenue - b.revenue);

    return {
      answer:
        `Here is the direct comparison between **${a.store}** and **${b.store}** from your active records:\n\n` +
        `• **${a.store}**: ${formatCurrency(a.revenue)} revenue · ${kpis.hasCostData ? `${formatCurrency(a.profit)} profit (${a.marginPct}% margin) · ` : ''}${formatNumber(a.sold)} units sold.\n` +
        `• **${b.store}**: ${formatCurrency(b.revenue)} revenue · ${kpis.hasCostData ? `${formatCurrency(b.profit)} profit (${b.marginPct}% margin) · ` : ''}${formatNumber(b.sold)} units sold.\n\n` +
        `**Summary:** **${leader.store}** leads by **${formatCurrency(revDiff)}** in revenue.`,
      sourceMode: 'Grounded Data Engine',
      highlights: [
        { label: `${a.store} Rev`, value: formatCurrency(a.revenue) },
        { label: `${b.store} Rev`, value: formatCurrency(b.revenue) },
        { label: 'Revenue Gap', value: formatCurrency(revDiff) },
      ],
    };
  }

  // Lowest price across shops for a product
  if (q.includes('lowest price') || q.includes('cheapest') || q.includes('price comparison')) {
    const matchedProduct =
      priceComparison.find((p) => q.includes(p.item.toLowerCase())) ||
      priceComparison.find((p) => {
        const words = p.item.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
        return words.some((w) => q.includes(w));
      });

    if (matchedProduct) {
      const storeLines = [...matchedProduct.stores]
        .sort((x, y) => x.sellingPrice - y.sellingPrice)
        .map((s) => `• **${s.store}**: ${formatExactCurrency(s.sellingPrice)} (${formatNumber(s.sold)} sold)`)
        .join('\n');

      return {
        answer:
          `**${matchedProduct.lowestStore}** offers the lowest selling price for **${matchedProduct.item}** at **${formatExactCurrency(matchedProduct.lowestPrice)}**` +
          (matchedProduct.spread > 0
            ? ` (saving **${formatExactCurrency(matchedProduct.spread)}** compared to **${matchedProduct.highestStore}** at ${formatExactCurrency(matchedProduct.highestPrice)}).`
            : '.') +
          `\n\n**Price breakdown across shops:**\n${storeLines}`,
        sourceMode: 'Grounded Data Engine',
        highlights: [
          { label: 'Lowest Price Shop', value: matchedProduct.lowestStore },
          { label: 'Lowest Price', value: formatExactCurrency(matchedProduct.lowestPrice) },
        ],
      };
    }
  }

  // 4. Top five products
  if (q.includes('top 5') || q.includes('top five') || q.includes('best 5')) {
    const top5 = products.slice(0, 5);
    return {
      answer:
        `Your **top ${top5.length} products** by revenue:\n\n` +
        top5
          .map(
            (p, idx) =>
              `${idx + 1}. **${p.item}** (${p.category}): **${formatExactCurrency(p.revenue)}** revenue · ${formatNumber(p.sold)} units sold` +
              (p.hasCostData ? ` · ${formatExactCurrency(p.profit)} profit` : '')
          )
          .join('\n'),
      sourceMode: 'Grounded Data Engine',
      highlights: top5.slice(0, 3).map((p) => ({ label: p.item, value: formatCurrency(p.revenue) })),
    };
  }

  // 6. Which category generates the most revenue
  if (q.includes('category') || q.includes('categories')) {
    const topCat = categories[0];
    if (!topCat) {
      return {
        answer: 'Category breakdown is unavailable in this dataset.',
        sourceMode: 'Grounded Data Engine',
        highlights: [],
      };
    }
    const sharePct = kpis.totalRevenue > 0 ? ((topCat.revenue / kpis.totalRevenue) * 100).toFixed(1) : '0';
    return {
      answer:
        `**${topCat.category}** generates the most revenue at **${formatExactCurrency(topCat.revenue)}** (**${sharePct}%** of total revenue) with **${formatNumber(topCat.sold)}** units sold.\n\n` +
        categories
          .slice(0, 5)
          .map((c, idx) => `${idx + 1}. **${c.category}**: ${formatExactCurrency(c.revenue)} (${formatNumber(c.sold)} units)`)
          .join('\n'),
      sourceMode: 'Grounded Data Engine',
      highlights: [
        { label: 'Top Category', value: topCat.category },
        { label: 'Category Revenue', value: formatCurrency(topCat.revenue) },
        { label: 'Share', value: `${sharePct}%` },
      ],
    };
  }

  // 5. Not selling / unsold / slow-moving products
  if (q.includes('not selling') || q.includes('unsold') || q.includes('slow') || q.includes('worst') || q.includes('low performing')) {
    const zeroSold = performance.zeroSalesProducts;
    const list = zeroSold.length > 0 ? zeroSold : unsoldItems;

    if (list.length === 0) {
      const lowest = [...products].sort((a, b) => a.sold - b.sold).slice(0, 3);
      return {
        answer:
          `Every product in your active dataset has recorded sales. The slowest-moving items are:\n\n` +
          lowest
            .map((p) => `• **${p.item}** (${p.category}): **${formatNumber(p.sold)}** sold`)
            .join('\n'),
        sourceMode: 'Grounded Data Engine',
        highlights: lowest.map((p) => ({ label: p.item, value: `${p.sold} sold` })),
      };
    }

    return {
      answer:
        `Found **${list.length}** non-selling or slow-moving product(s) requiring attention:\n\n` +
        list
          .slice(0, 6)
          .map(
            (p) =>
              `• **${p.item}** (${p.category}): **${formatNumber(p.sold)}** sold` +
              (p.hasStock ? ` · **${formatNumber(p.unsold)}** unsold units sitting in stock` : '') +
              ` (price ${formatExactCurrency(p.avgSellingPrice)})`
          )
          .join('\n') +
        `\n\n**Recommendation:** Consider bundling or running a targeted promotion on **${list[0].item}** to free up working capital.`,
      sourceMode: 'Grounded Data Engine',
      highlights: [
        { label: 'Flagged SKUs', value: String(list.length) },
        ...(kpis.hasStockData ? [{ label: 'Total Unsold Stock', value: formatNumber(kpis.unsoldProducts) }] : []),
      ],
    };
  }

  // 9. Restock recommendations
  if (q.includes('restock') || q.includes('inventory') || q.includes('out of stock') || q.includes('low stock')) {
    if (!kpis.hasStockData) {
      return {
        answer:
          'Remaining Stock / Inventory columns were not included in your uploaded file, so restock quantities cannot be calculated without guessing stock levels.',
        sourceMode: 'Grounded Data Engine',
        highlights: [],
      };
    }
    if (restockRecommendations.length === 0) {
      return {
        answer: `Stock levels look healthy across your active products. Total available stock is **${formatNumber(kpis.availableStock)}** units across **${kpis.uniqueProducts}** unique SKUs.`,
        sourceMode: 'Grounded Data Engine',
        highlights: [{ label: 'Available Stock', value: formatNumber(kpis.availableStock) }],
      };
    }

    return {
      answer:
        `Prioritize restocking these items (assuming a **14-day stock coverage target** from observed daily sales velocity):\n\n` +
        restockRecommendations
          .slice(0, 6)
          .map(
            (p) =>
              `• **${p.item}** (${p.category}): **${formatNumber(p.availableStock)}** left vs. **${formatNumber(p.sold)}** sold → Suggested restock: **+${formatNumber(p.suggestedRestockQty)} units**`
          )
          .join('\n'),
      sourceMode: 'Grounded Data Engine',
      highlights: restockRecommendations.slice(0, 3).map((p) => ({
        label: p.item,
        value: `${p.availableStock} left (+${p.suggestedRestockQty})`,
      })),
    };
  }

  // 3 & 7. Highest profit / average profit margin
  if (q.includes('profit') || q.includes('margin')) {
    if (!kpis.hasCostData) {
      return {
        answer:
          'Profit and profit margin cannot be calculated because **Purchase Price** data is missing from the uploaded dataset.',
        sourceMode: 'Grounded Data Engine',
        highlights: [{ label: 'Total Revenue', value: formatCurrency(kpis.totalRevenue) }],
      };
    }
    const byProfit = [...products].filter((p) => p.hasCostData).sort((a, b) => b.profit - a.profit).slice(0, 5);
    return {
      answer:
        `Your overall gross profit is **${formatExactCurrency(kpis.grossProfit)}** with an average profit margin of **${kpis.profitMarginPct}%**. Top profit-generating products:\n\n` +
        byProfit
          .map(
            (p, idx) =>
              `${idx + 1}. **${p.item}**: **${formatExactCurrency(p.profit)}** profit (${p.marginPct}% margin) on ${formatNumber(p.sold)} units sold.`
          )
          .join('\n'),
      sourceMode: 'Grounded Data Engine',
      highlights: [
        { label: 'Gross Profit', value: formatCurrency(kpis.grossProfit) },
        { label: 'Top Profit SKU', value: byProfit[0]?.item || '—' },
        { label: 'Avg Margin', value: `${kpis.profitMarginPct}%` },
      ],
    };
  }

  // 1. Total revenue
  if (q.includes('revenue') || q.includes('total sales') || q.includes('how much')) {
    const topStore = stores[0];
    return {
      answer:
        `Across **${kpis.storeCount}** store(s) and **${kpis.uniqueProducts}** unique products, your total revenue is **${formatExactCurrency(kpis.totalRevenue)}** from **${formatNumber(kpis.totalUnitsSold)}** units sold` +
        (kpis.hasCostData
          ? `, generating **${formatExactCurrency(kpis.grossProfit)}** in gross profit (**${kpis.profitMarginPct}%** margin).`
          : ' (Purchase Price data was not provided, so profit is withheld).') +
        (topStore
          ? `\n\nThe top-performing shop is **${topStore.store}** contributing **${formatCurrency(topStore.revenue)}**.`
          : ''),
      sourceMode: 'Grounded Data Engine',
      highlights: [
        { label: 'Total Revenue', value: formatCurrency(kpis.totalRevenue) },
        { label: 'Gross Profit', value: kpis.hasCostData ? formatCurrency(kpis.grossProfit) : 'N/A' },
        { label: 'Units Sold', value: formatNumber(kpis.totalUnitsSold) },
      ],
    };
  }

  // 2. Which product sold the most? (and general fallback)
  const topByUnits = top10BestSelling[0] || products[0];
  const topByRevenue = products[0];

  return {
    answer:
      `• **Highest Unit Sales:** **${topByUnits.item}** leads volume with **${formatNumber(topByUnits.sold)}** units sold (${formatCurrency(topByUnits.revenue)} revenue).\n` +
      `• **Highest Revenue:** **${topByRevenue.item}** leads revenue at **${formatCurrency(topByRevenue.revenue)}** (${formatNumber(topByRevenue.sold)} units sold` +
      (topByRevenue.hasCostData ? `, ${formatCurrency(topByRevenue.profit)} profit` : '') +
      `).\n\nOverall portfolio: **${formatCurrency(kpis.totalRevenue)}** revenue across **${kpis.uniqueProducts}** unique SKUs and **${kpis.storeCount}** store(s).`,
    sourceMode: 'Grounded Data Engine',
    highlights: [
      { label: 'Most Sold SKU', value: `${topByUnits.item} (${formatNumber(topByUnits.sold)})` },
      { label: 'Top Revenue SKU', value: `${topByRevenue.item} (${formatCurrency(topByRevenue.revenue)})` },
    ],
  };
}

export async function askRetailAiAssistant({
  question,
  records,
  selectedStore,
  history = [],
  conversationId = null,
  retailerId = null,
  datasetId = null,
}) {
  const analytics = computeRetailAnalytics(records, selectedStore);
  const context = buildCompactDatasetContext(records, analytics);
  const filters =
    selectedStore && typeof selectedStore === 'object'
      ? selectedStore
      : { store: selectedStore || 'ALL' };

  try {
    const response = await apiClient.chatWithAi({
      question,
      selectedStore,
      retailerId: retailerId || undefined,
      datasetId: datasetId || undefined,
      conversationId: conversationId || undefined,
      filters,
      history: history.slice(-8).map((m) => ({ role: m.role, content: m.content })),
      datasetContext: context,
    });
    if (response?.answer) {
      return {
        answer: response.answer,
        sourceMode: response.provider
          ? response.fallbackUsed
            ? `Fallback (${response.provider})`
            : response.provider
          : 'Backend Grounded AI',
        conversationId: response.conversationId || conversationId,
        fallbackUsed: Boolean(response.fallbackUsed),
        highlights: response.highlights || [],
      };
    }
  } catch {
    // Backend unavailable or running in pure frontend Demo Mode -> use grounded local analyzer
  }

  return answerFromRetailData(question, records, selectedStore);
}
