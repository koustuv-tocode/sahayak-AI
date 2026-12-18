import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {
  parseSpreadsheetBuffer,
  previewSpreadsheetBuffer,
} from '../src/services/excelService.js';
import { analyzeSalesRecords } from '../src/services/salesAnalysisService.js';
import { generateRetailAiReply } from '../src/services/aiService.js';

function makeXlsxBuffer(rows, bookType = 'xlsx') {
  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sales');
  return XLSX.write(wb, { type: 'buffer', bookType });
}

test('parses standard .xlsx, computes exact revenue, cost, gross profit, margin, and restock', () => {
  const rows = [
    ['Date', 'Retailer', 'Product ID', 'Product Name', 'Category', 'Purchase Price', 'Selling Price', 'Quantity Sold', 'Remaining Stock', 'Order ID'],
    ['2026-10-05', 'North Shop', 'SKU-1', 'Alpha Headphones', 'Audio', 40, 100, 10, 5, 'ORD-1'],
    ['2026-11-12', 'North Shop', 'SKU-1', 'Alpha Headphones', 'Audio', 40, 100, 15, 3, 'ORD-2'],
    ['2026-11-14', 'North Shop', 'SKU-2', 'Beta Cable', 'Accessories', 12, 10, 5, 50, 'ORD-3'],
    ['2026-11-15', 'North Shop', 'SKU-3', 'Gamma Stand', 'Accessories', 15, 30, 0, 25, 'ORD-4'],
  ];
  const buf = makeXlsxBuffer(rows, 'xlsx');
  const parsed = parseSpreadsheetBuffer(buf, 'north_shop.xlsx');
  const analysis = analyzeSalesRecords(parsed.records);

  // Revenue = (100*10) + (100*15) + (10*5) + (30*0) = 1000 + 1500 + 50 + 0 = 2550
  assert.equal(analysis.kpis.totalRevenue, 2550);
  // Purchase Cost = (40*10) + (40*15) + (12*5) + (15*0) = 400 + 600 + 60 = 1060
  assert.equal(analysis.kpis.totalPurchaseCost, 1060);
  // Gross Profit = 2550 - 1060 = 1490
  assert.equal(analysis.kpis.grossProfit, 1490);
  // Profit Margin = (1490 / 2550) * 100 = 58.4
  assert.equal(analysis.kpis.profitMarginPct, 58.4);
  assert.equal(analysis.kpis.totalUnitsSold, 30);
  assert.equal(analysis.kpis.uniqueProducts, 3);
  assert.equal(analysis.kpis.hasCostData, true);
  assert.equal(analysis.kpis.hasStockData, true);

  // Loss generating SKU (Beta Cable: revenue 50, cost 60 => -10)
  assert.equal(analysis.performance.lossGeneratingProducts.length, 1);
  assert.equal(analysis.performance.lossGeneratingProducts[0].item, 'Beta Cable');

  // Zero sales SKU
  assert.equal(analysis.performance.zeroSalesProducts.length, 1);
  assert.equal(analysis.performance.zeroSalesProducts[0].item, 'Gamma Stand');

  // Month-over-month comparison (Oct vs Nov)
  assert.equal(analysis.periodComparison.basis, 'monthly');
  assert.equal(analysis.periodComparison.previousRevenue, 1000);
  assert.equal(analysis.periodComparison.currentRevenue, 1550);
});

test('handles custom non-standard column mapping on .xls file', () => {
  const rows = [
    ['Merch Title', 'Section', 'Ask Price', 'Buy Cost', 'Qty', 'On Shelf'],
    ['Leather Wallet', 'Fashion', 45, 20, 12, 8],
    ['Canvas Belt', 'Fashion', 25, 10, 8, 30],
  ];
  const buf = makeXlsxBuffer(rows, 'xls');
  const preview = previewSpreadsheetBuffer(buf, 'boutique_legacy.xls');
  assert.deepEqual(preview.headers, ['Merch Title', 'Section', 'Ask Price', 'Buy Cost', 'Qty', 'On Shelf']);

  const parsed = parseSpreadsheetBuffer(buf, 'boutique_legacy.xls', {
    storeName: 'Boutique Legacy',
    columnMapping: {
      item: 'Merch Title',
      category: 'Section',
      sellingPrice: 'Ask Price',
      purchasePrice: 'Buy Cost',
      sold: 'Qty',
      stock: 'On Shelf',
    },
  });

  const analysis = analyzeSalesRecords(parsed.records);
  assert.equal(analysis.kpis.totalRevenue, 45 * 12 + 25 * 8);
  assert.equal(analysis.kpis.totalPurchaseCost, 20 * 12 + 10 * 8);
  assert.equal(analysis.kpis.grossProfit, 740 - 320);
  assert.equal(analysis.stores[0].store, 'Boutique Legacy');
});

test('handles .csv missing purchase price and stock without inventing values, and deduplicates rows', () => {
  const csv = [
    'Product Name,Category,Selling Price,Quantity Sold,Date',
    'Ceramic Mug,Kitchen,15,4,2026-12-01',
    'Ceramic Mug,Kitchen,15,4,2026-12-01', // Exact duplicate row!
    'Steel Bottle,Kitchen,20,,2026-12-02', // Empty sold cell -> 0 sold
  ].join('\n');

  const buf = Buffer.from(csv, 'utf-8');
  const parsed = parseSpreadsheetBuffer(buf, 'kitchen_pos.csv');
  assert.equal(parsed.duplicatesRemoved, 1);
  assert.equal(parsed.hasPurchasePriceData, false);
  assert.equal(parsed.hasStockData, false);

  const analysis = analyzeSalesRecords(parsed.records);
  assert.equal(analysis.kpis.totalRevenue, 60); // Only counted once!
  assert.equal(analysis.kpis.totalUnitsSold, 4);
  assert.equal(analysis.kpis.totalPurchaseCost, null);
  assert.equal(analysis.kpis.grossProfit, null);
  assert.equal(analysis.kpis.profitMarginPct, null);
  assert.equal(analysis.kpis.availableStock, null);
});

test('AI chatbot answers grounded questions accurately and reports unavailable cost data', async () => {
  const csv = [
    'Product Name,Category,Selling Price,Quantity Sold,Date',
    'Ceramic Mug,Kitchen,15,4,2026-12-01',
  ].join('\n');
  const parsed = parseSpreadsheetBuffer(Buffer.from(csv, 'utf-8'), 'pos.csv');
  const analysis = analyzeSalesRecords(parsed.records);

  const context = {
    summary: analysis.kpis,
    categories: analysis.categories,
    stores: analysis.stores,
    topProductsByRevenue: analysis.products,
    topProductsByUnits: analysis.top10BestSelling,
    zeroSalesProducts: analysis.performance.zeroSalesProducts,
    restockAlerts: analysis.restockRecommendations,
    monthlyTrends: analysis.monthlyTrends,
    periodComparison: analysis.periodComparison,
  };

  const revReply = await generateRetailAiReply({
    question: 'What is my total revenue?',
    datasetContext: context,
  });
  assert.match(revReply.answer, /\$60\.00/);

  const profitReply = await generateRetailAiReply({
    question: 'What is my average profit margin?',
    datasetContext: context,
  });
  assert.match(profitReply.answer.toLowerCase(), /purchase price.*missing|cannot be calculated/);
});
