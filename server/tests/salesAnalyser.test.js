import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {
  parseSpreadsheetBuffer,
  previewSpreadsheetBuffer,
} from '../src/services/excelService.js';
import { analyzeSalesRecords } from '../src/services/salesAnalysisService.js';
import {
  classifyAiError,
  generateRetailAiReply,
  retryWithExponentialBackoff,
} from '../src/services/aiService.js';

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

test('flags invalid numeric rows instead of silently coercing and computes partial cost profit accurately', () => {
  const csv = [
    'Product Name,Category,Purchase Price,Selling Price,Quantity Sold,Date',
    'Widget A,electronics,40,100,10,2026-12-01', // Cost=400, Rev=1000, Profit=600
    'Widget B,ELECTRONICS,,50,10,2026-12-02', // Missing cost! Rev=500, must NOT inflate profit
    'Bad Row,Electronics,10,notanumber,5,2026-12-03', // Invalid numeric selling price
  ].join('\n');

  const parsed = parseSpreadsheetBuffer(Buffer.from(csv, 'utf-8'), 'partial_cost.csv');
  assert.equal(parsed.invalidRowCount, 1);
  assert.equal(parsed.invalidRows.length, 1);
  assert.equal(parsed.records.length, 2);
  // Category normalization merges 'electronics' and 'ELECTRONICS'
  assert.equal(parsed.records[0].category, 'Electronics');
  assert.equal(parsed.records[1].category, 'Electronics');

  const analysis = analyzeSalesRecords(parsed.records);
  assert.equal(analysis.kpis.totalRevenue, 1500);
  assert.equal(analysis.kpis.totalPurchaseCost, 400);
  // Gross profit is strictly over cost-covered revenue (1000 - 400 = 600), NOT 1500 - 400 = 1100!
  assert.equal(analysis.kpis.grossProfit, 600);
  assert.equal(analysis.kpis.profitMarginPct, 60);
  assert.equal(analysis.kpis.partialCostData, true);
  assert.equal(analysis.categories.length, 1);
});

test('AI service falls back gracefully when Gemini API key is invalid or unreachable', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'invalid-test-key-should-not-leak';
  try {
    const reply = await generateRetailAiReply({
      question: 'What is my total revenue?',
      datasetContext: {
        summary: { totalRevenue: 250, totalUnitsSold: 10, uniqueProducts: 2, hasCostData: false, hasStockData: false },
        topProductsByRevenue: [{ item: 'Test Mug', category: 'Kitchen', revenue: 250, sold: 10, hasCostData: false }],
        topProductsByUnits: [{ item: 'Test Mug', category: 'Kitchen', revenue: 250, sold: 10 }],
      },
    });
    assert.equal(reply.fallbackUsed, true);
    assert.match(reply.answer, /\$250\.00/);
    assert.doesNotMatch(reply.answer, /invalid-test-key-should-not-leak/);
  } finally {
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
  }
});

test('classifyAiError distinguishes HTTP 503/429 transient errors from invalid API key errors', () => {
  const err503 = Object.assign(new Error('503 Service Unavailable: model is overloaded due to high demand'), {
    status: 503,
  });
  const c503 = classifyAiError(err503);
  assert.equal(c503.code, 'OVERLOADED');
  assert.equal(c503.retryable, true);

  const err429 = Object.assign(new Error('RESOURCE_EXHAUSTED: quota exceeded'), { status: 429 });
  const c429 = classifyAiError(err429);
  assert.equal(c429.code, 'RATE_LIMITED');
  assert.equal(c429.retryable, true);

  const err401 = Object.assign(new Error('API_KEY_INVALID: API key not valid'), { status: 400 });
  const c401 = classifyAiError(err401);
  assert.equal(c401.code, 'AUTH_ERROR');
  assert.equal(c401.retryable, false);

  // Even if message mentions "api key" alongside 503 high demand, never treat as AUTH_ERROR
  const ambiguous503 = Object.assign(new Error('HTTP 503 high demand for api key project'), { status: 503 });
  assert.equal(classifyAiError(ambiguous503).code, 'OVERLOADED');
});

test('Gemini HTTP 503 retries with exponential backoff and succeeds when capacity recovers', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'unit-test-gemini-placeholder';
  const delays = [];
  let calls = 0;

  try {
    const reply = await generateRetailAiReply(
      {
        question: 'What is my total revenue?',
        datasetContext: {
          summary: { totalRevenue: 980, totalUnitsSold: 14, uniqueProducts: 2, hasCostData: false, hasStockData: false },
          topProductsByRevenue: [{ item: 'Desk Lamp', category: 'Home', revenue: 980, sold: 14 }],
        },
      },
      {
        maxRetries: 2,
        baseDelayMs: 500,
        sleepFn: async (ms) => {
          delays.push(ms);
        },
        callGemini: async () => {
          calls += 1;
          if (calls < 3) {
            throw Object.assign(new Error('503 Service Unavailable'), { status: 503 });
          }
          return 'Your verified total revenue is $980.00 across 14 units sold.';
        },
      }
    );

    assert.equal(calls, 3);
    assert.deepEqual(delays, [500, 1000]);
    assert.equal(reply.fallbackUsed, false);
    assert.equal(reply.attempts, 3);
    assert.match(reply.provider, /Google Gemini/);
    assert.match(reply.answer, /\$980\.00/);
  } finally {
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
  }
});

test('Persistent Gemini HTTP 503 and 429 fall back gracefully with grounded data and clear notice', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'unit-test-gemini-placeholder';

  const ctx = {
    summary: { totalRevenue: 1250, totalUnitsSold: 25, uniqueProducts: 1, hasCostData: false, hasStockData: false },
    topProductsByRevenue: [{ item: 'Smart Kettle', category: 'Kitchen', revenue: 1250, sold: 25, hasCostData: false }],
    topProductsByUnits: [{ item: 'Smart Kettle', category: 'Kitchen', revenue: 1250, sold: 25 }],
  };

  try {
    const delays503 = [];
    const reply503 = await generateRetailAiReply(
      { question: 'What is my total revenue?', datasetContext: ctx },
      {
        maxRetries: 2,
        baseDelayMs: 300,
        sleepFn: async (ms) => delays503.push(ms),
        callGemini: async () => {
          throw Object.assign(new Error('503 model overloaded'), { status: 503 });
        },
      }
    );
    assert.deepEqual(delays503, [300, 600]);
    assert.equal(reply503.fallbackUsed, true);
    assert.equal(reply503.fallbackReason, 'OVERLOADED');
    assert.equal(reply503.attempts, 3);
    assert.match(reply503.answer, /HTTP 503/);
    assert.match(reply503.answer, /\$1,250\.00/);
    assert.doesNotMatch(reply503.answer.toLowerCase(), /invalid api key|credentials could not be validated/);

    const delays429 = [];
    const reply429 = await generateRetailAiReply(
      { question: 'What is my total revenue?', datasetContext: ctx },
      {
        maxRetries: 2,
        baseDelayMs: 250,
        sleepFn: async (ms) => delays429.push(ms),
        callGemini: async () => {
          throw Object.assign(new Error('429 rate limit exceeded'), { status: 429 });
        },
      }
    );
    assert.deepEqual(delays429, [250, 500]);
    assert.equal(reply429.fallbackUsed, true);
    assert.equal(reply429.fallbackReason, 'RATE_LIMITED');
    assert.equal(reply429.attempts, 3);
    assert.match(reply429.answer, /HTTP 429/);
    assert.match(reply429.answer, /\$1,250\.00/);

    // AUTH_ERROR must NOT retry
    let authCalls = 0;
    const replyAuth = await generateRetailAiReply(
      { question: 'What is my total revenue?', datasetContext: ctx },
      {
        maxRetries: 2,
        baseDelayMs: 200,
        sleepFn: async () => {},
        callGemini: async () => {
          authCalls += 1;
          throw Object.assign(new Error('API_KEY_INVALID'), { status: 401 });
        },
      }
    );
    assert.equal(authCalls, 1);
    assert.equal(replyAuth.fallbackUsed, true);
    assert.equal(replyAuth.fallbackReason, 'AUTH_ERROR');
  } finally {
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
  }
});
