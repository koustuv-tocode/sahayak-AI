import * as XLSX from 'xlsx';

export const ALLOWED_EXTENSIONS = ['.xlsx', '.xls', '.csv'];

export const EXPECTED_SCHEMA_FIELDS = [
  { key: 'store', label: 'Retailer / Shop Name', required: false },
  { key: 'sku', label: 'Product ID / SKU', required: false },
  { key: 'item', label: 'Product Name', required: true },
  { key: 'category', label: 'Category', required: false },
  { key: 'purchasePrice', label: 'Purchase Price', required: false },
  { key: 'sellingPrice', label: 'Selling Price', required: true },
  { key: 'sold', label: 'Quantity Sold', required: true },
  { key: 'stock', label: 'Remaining Stock', required: false },
  { key: 'unsold', label: 'Unsold Inventory', required: false },
  { key: 'date', label: 'Date', required: false },
  { key: 'revenue', label: 'Total Revenue', required: false },
  { key: 'profit', label: 'Profit', required: false },
  { key: 'orderId', label: 'Order / Transaction ID', required: false },
];

const COLUMN_ALIASES = {
  store: [
    'store', 'store name', 'store_name', 'storename', 'shop', 'shop name', 'shop_name',
    'retailer', 'retailer name', 'retailer_name', 'branch', 'outlet', 'location', 'store id',
  ],
  sku: [
    'sku', 'product id', 'product_id', 'productid', 'product code', 'product_code',
    'item code', 'item_code', 'item id', 'item_id', 'code', 'barcode', 'upc',
  ],
  item: [
    'product name', 'product_name', 'productname', 'item name', 'item_name', 'itemname',
    'product', 'item', 'sku name', 'description', 'item description', 'title',
    'merchandise', 'goods', 'name',
  ],
  category: [
    'category', 'product category', 'item category', 'cat', 'dept', 'department',
    'group', 'segment', 'type', 'division',
  ],
  purchasePrice: [
    'purchase price', 'purchase_price', 'purchaseprice', 'cost price', 'cost_price',
    'buying price', 'buying_price', 'unit cost', 'unit_cost', 'cost', 'cp',
    'cogs per unit', 'wholesale price', 'supplier price',
  ],
  sellingPrice: [
    'selling price', 'selling_price', 'sellingprice', 'unit price', 'unit_price',
    'unitprice', 'price', 'sale price', 'rate', 'mrp', 'retail price', 'sp',
  ],
  sold: [
    'total products sold', 'products sold', 'units sold', 'units_sold', 'unitssold',
    'qty sold', 'quantity sold', 'quantity_sold', 'sold', 'quantity', 'qty', 'units',
    'sales qty', 'volume',
  ],
  stock: [
    'remaining stock', 'remaining_stock', 'available stock', 'available_stock',
    'availablestock', 'stock', 'inventory', 'stock on hand', 'qty on hand',
    'closing stock', 'current stock', 'in stock', 'stock left',
  ],
  unsold: [
    'unsold products', 'unsold_products', 'unsold', 'unsold qty', 'unsold units',
    'unsold inventory', 'leftover', 'not sold', 'closing unsold',
  ],
  date: [
    'date', 'sale date', 'sale_date', 'saledate', 'order date', 'order_date',
    'transaction date', 'txn date', 'day', 'month', 'period', 'timestamp',
  ],
  revenue: [
    'total revenue', 'total_revenue', 'revenue', 'total sales', 'total_sales',
    'totalsales', 'sales', 'gross sales', 'net sales', 'amount', 'sale amount',
    'total amount', 'line total',
  ],
  profit: [
    'profit', 'net profit', 'net_profit', 'gross profit', 'gross_profit',
    'margin amount', 'earnings', 'total profit',
  ],
  orderId: [
    'order id', 'order_id', 'orderid', 'transaction id', 'transaction_id', 'txn id',
    'invoice', 'invoice id', 'invoice_no', 'receipt', 'receipt id', 'bill no',
  ],
};

function normalizeHeader(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\r\n]+/g, ' ')
    .replace(/[^a-z0-9\s_]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseNumeric(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : NaN;
  }
  if (value == null || value === '') return NaN;
  const cleaned = String(value)
    .trim()
    .replace(/[$€£¥₹,\s]/g, '')
    .replace(/^\((.*)\)$/, '-$1');
  if (!cleaned) return NaN;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : NaN;
}

function parseDateValue(value) {
  if (value == null || value === '') return '';
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === 'number' && value > 20000 && value < 90000) {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed?.y && parsed?.m && parsed?.d) {
      return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }
  const str = String(value).trim();
  const isoMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }
  const dmyMatch = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyMatch) {
    const p1 = Number(dmyMatch[1]);
    const p2 = Number(dmyMatch[2]);
    const month = p1 > 12 ? p2 : p1;
    const day = p1 > 12 ? p1 : p2;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${dmyMatch[3]}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }
  const dt = new Date(str);
  if (!Number.isNaN(dt.getTime())) {
    return dt.toISOString().slice(0, 10);
  }
  return '';
}

function cleanStoreNameFromFile(fileName, sheetName, totalSheets) {
  const base = String(fileName || '')
    .replace(/\.(xlsx|xls|csv)$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\b(sales|report|data|sheet|export|retail|inventory)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  const genericSheet = /^(sheet\s*\d+|sales|data|report|summary)$/i.test(String(sheetName).trim());
  if (totalSheets > 1 && sheetName && !genericSheet) {
    return base ? `${base} (${sheetName.trim()})` : sheetName.trim();
  }
  return base || (sheetName && !genericSheet ? sheetName.trim() : '') || 'Uploaded Retailer';
}

function detectHeaderRow(matrix) {
  let bestIdx = 0;
  let bestScore = -1;
  const maxScan = Math.min(matrix.length, 15);

  for (let r = 0; r < maxScan; r++) {
    const row = matrix[r];
    if (!Array.isArray(row)) continue;
    let score = 0;
    let nonEmpty = 0;

    for (const cell of row) {
      const norm = normalizeHeader(cell);
      if (!norm) continue;
      nonEmpty++;
      for (const aliases of Object.values(COLUMN_ALIASES)) {
        if (aliases.includes(norm)) {
          score += 3;
          break;
        }
      }
    }

    if (nonEmpty >= 2 && score > bestScore) {
      bestScore = score;
      bestIdx = r;
    }
  }
  return bestIdx;
}

export function mapColumns(headers) {
  const mapping = {};
  const normalizedHeaders = headers.map((h) => normalizeHeader(h));

  // Pass 1: exact alias match
  for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
    for (let i = 0; i < normalizedHeaders.length; i++) {
      if (Object.values(mapping).includes(i)) continue;
      if (aliases.includes(normalizedHeaders[i])) {
        mapping[field] = i;
        break;
      }
    }
  }

  // Pass 2: partial contains match for unmapped fields
  for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
    if (mapping[field] !== undefined) continue;
    for (let i = 0; i < normalizedHeaders.length; i++) {
      if (Object.values(mapping).includes(i)) continue;
      const h = normalizedHeaders[i];
      if (!h) continue;
      if (aliases.some((alias) => alias.length >= 4 && h.includes(alias))) {
        mapping[field] = i;
        break;
      }
    }
  }

  return mapping;
}

function serializeCell(val) {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  return val ?? '';
}

export function validateFileExtension(fileName) {
  const lower = String(fileName || '').toLowerCase();
  return ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export async function previewRetailWorkbook(file) {
  if (!file) {
    throw new Error('No file provided.');
  }
  if (!validateFileExtension(file.name)) {
    throw new Error(
      `Unsupported file format for "${file.name}". Please upload a .xlsx, .xls, or .csv file.`
    );
  }
  if (file.size === 0) {
    throw new Error(`The file "${file.name}" is empty.`);
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });

  if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
    throw new Error(`Workbook "${file.name}" contains no readable sheets.`);
  }

  const sheets = [];
  for (const sheetName of workbook.SheetNames) {
    const worksheet = workbook.Sheets[sheetName];
    const matrix = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
    if (!matrix || matrix.length < 2) continue;

    const headerRowIdx = detectHeaderRow(matrix);
    const headers = matrix[headerRowIdx].map(
      (h, i) => String(h ?? '').trim() || `Column_${i + 1}`
    );
    const rawRows = matrix
      .slice(headerRowIdx + 1)
      .filter((row) => Array.isArray(row) && row.some((c) => String(c ?? '').trim() !== ''))
      .map((row) => headers.map((_, idx) => serializeCell(row[idx])));

    if (rawRows.length === 0) continue;

    const suggestedMapping = mapColumns(headers);
    sheets.push({
      sheetName,
      headers,
      rawRows,
      sampleRows: rawRows.slice(0, 25),
      suggestedMapping,
      missingRequired: EXPECTED_SCHEMA_FIELDS.filter(
        (f) => f.required && suggestedMapping[f.key] === undefined
      ).map((f) => f.label),
      missingOptional: EXPECTED_SCHEMA_FIELDS.filter(
        (f) => !f.required && suggestedMapping[f.key] === undefined
      ).map((f) => f.label),
    });
  }

  if (sheets.length === 0) {
    throw new Error(`No data rows were found in "${file.name}".`);
  }

  return {
    fileName: file.name,
    fileSize: file.size,
    totalSheets: workbook.SheetNames.length,
    sheets,
    primarySheet: sheets[0],
  };
}

export function parseWorkbookWithMapping(previewData, customMappingsBySheet = {}, options = {}) {
  const { fileName, fileSize, totalSheets, sheets } = previewData;
  const allRecords = [];
  const storeRegistry = new Map();
  const sheetReports = [];

  for (const sheet of sheets) {
    const mapping =
      customMappingsBySheet?.[sheet.sheetName] ||
      (sheet.sheetName === sheets[0].sheetName && customMappingsBySheet?.default) ||
      sheet.suggestedMapping ||
      mapColumns(sheet.headers);

    // Clean mapping removing unassigned (-1, '', null, undefined)
    const cleanMapping = {};
    for (const [k, v] of Object.entries(mapping)) {
      if (v !== null && v !== undefined && v !== '' && Number(v) >= 0 && Number(v) < sheet.headers.length) {
        cleanMapping[k] = Number(v);
      }
    }

    const recognizedFields = Object.keys(cleanMapping);
    const missingRequired = EXPECTED_SCHEMA_FIELDS.filter(
      (f) => f.required && cleanMapping[f.key] === undefined
    ).map((f) => f.label);

    const missingOptional = EXPECTED_SCHEMA_FIELDS.filter(
      (f) => !f.required && cleanMapping[f.key] === undefined
    ).map((f) => f.label);

    const fallbackStore =
      options.storeName?.trim() || cleanStoreNameFromFile(fileName, sheet.sheetName, totalSheets);

    let parsedRowCount = 0;
    let invalidRowCount = 0;
    let duplicatesRemoved = 0;
    let emptyCellsHandled = 0;
    const rowWarnings = [];
    const seenSignatures = new Set();

    for (let r = 0; r < sheet.rawRows.length; r++) {
      const row = sheet.rawRows[r];
      if (!Array.isArray(row) || row.every((c) => String(c ?? '').trim() === '')) continue;

      const rawItem =
        cleanMapping.item !== undefined ? String(row[cleanMapping.item] ?? '').trim() : '';
      if (!rawItem || /^(total|grand total|subtotal|summary)$/i.test(rawItem)) {
        continue;
      }

      for (const colIdx of Object.values(cleanMapping)) {
        if (row[colIdx] === '' || row[colIdx] === null || row[colIdx] === undefined) {
          emptyCellsHandled++;
        }
      }

      const sku =
        cleanMapping.sku !== undefined && String(row[cleanMapping.sku] ?? '').trim()
          ? String(row[cleanMapping.sku]).trim()
          : rawItem
              .toUpperCase()
              .replace(/[^A-Z0-9]+/g, '-')
              .replace(/^-|-$/g, '')
              .slice(0, 14) || `SKU-${r + 1}`;

      const category =
        cleanMapping.category !== undefined && String(row[cleanMapping.category] ?? '').trim()
          ? String(row[cleanMapping.category]).trim()
          : 'General Retail';

      const storeName =
        cleanMapping.store !== undefined && String(row[cleanMapping.store] ?? '').trim()
          ? String(row[cleanMapping.store]).trim()
          : fallbackStore;

      const orderId =
        cleanMapping.orderId !== undefined && String(row[cleanMapping.orderId] ?? '').trim()
          ? String(row[cleanMapping.orderId]).trim()
          : '';

      const date = cleanMapping.date !== undefined ? parseDateValue(row[cleanMapping.date]) : '';

      let sold = cleanMapping.sold !== undefined ? parseNumeric(row[cleanMapping.sold]) : NaN;
      let sellingPrice =
        cleanMapping.sellingPrice !== undefined ? parseNumeric(row[cleanMapping.sellingPrice]) : NaN;
      const purchasePriceCol =
        cleanMapping.purchasePrice !== undefined ? parseNumeric(row[cleanMapping.purchasePrice]) : NaN;
      const revenueCol =
        cleanMapping.revenue !== undefined ? parseNumeric(row[cleanMapping.revenue]) : NaN;
      const profitCol =
        cleanMapping.profit !== undefined ? parseNumeric(row[cleanMapping.profit]) : NaN;
      const stockCol =
        cleanMapping.stock !== undefined ? parseNumeric(row[cleanMapping.stock]) : NaN;
      const unsoldCol =
        cleanMapping.unsold !== undefined ? parseNumeric(row[cleanMapping.unsold]) : NaN;

      // Cross-derive sold or sellingPrice only from valid numeric columns
      if (Number.isNaN(sold) && !Number.isNaN(revenueCol) && !Number.isNaN(sellingPrice) && sellingPrice > 0) {
        sold = Math.round(revenueCol / sellingPrice);
      }
      if (Number.isNaN(sellingPrice) && !Number.isNaN(revenueCol) && !Number.isNaN(sold) && sold > 0) {
        sellingPrice = Number((revenueCol / sold).toFixed(2));
      }
      if (Number.isNaN(sold)) sold = 0;
      if (Number.isNaN(sellingPrice)) sellingPrice = 0;

      if (sold < 0 || sellingPrice < 0) {
        invalidRowCount++;
        if (rowWarnings.length < 5) {
          rowWarnings.push(`Row ${r + 1}: Negative sold quantity or price skipped for "${rawItem}".`);
        }
        continue;
      }

      const cleanSold = Math.round(sold);
      const cleanSellingPrice = Number(sellingPrice.toFixed(2));

      // Exact formula: Total Revenue = Sum of (Selling Price * Quantity Sold)
      const revenue =
        cleanSellingPrice > 0 || cleanSold === 0
          ? Number((cleanSellingPrice * cleanSold).toFixed(2))
          : !Number.isNaN(revenueCol)
          ? Number(revenueCol.toFixed(2))
          : 0;

      // Do NOT invent purchase price or profit when cost data is missing
      const hasPurchasePrice = !Number.isNaN(purchasePriceCol) && purchasePriceCol >= 0;
      let cleanPurchasePrice = null;
      let purchaseCost = null;
      let profit = null;
      let hasCostData = false;

      if (hasPurchasePrice) {
        cleanPurchasePrice = Number(purchasePriceCol.toFixed(2));
        purchaseCost = Number((cleanPurchasePrice * cleanSold).toFixed(2));
        profit = Number((revenue - purchaseCost).toFixed(2));
        hasCostData = true;
      } else if (!Number.isNaN(profitCol)) {
        profit = Number(profitCol.toFixed(2));
        purchaseCost = Number((revenue - profit).toFixed(2));
        cleanPurchasePrice = cleanSold > 0 ? Number(Math.max(0, purchaseCost / cleanSold).toFixed(2)) : null;
        hasCostData = true;
      }

      const hasStock = !Number.isNaN(stockCol) || !Number.isNaN(unsoldCol);
      const stock = !Number.isNaN(stockCol)
        ? Math.max(0, Math.round(stockCol))
        : !Number.isNaN(unsoldCol)
        ? Math.max(0, Math.round(unsoldCol))
        : null;
      const unsold = !Number.isNaN(unsoldCol) ? Math.max(0, Math.round(unsoldCol)) : stock;

      const signature = [
        date,
        storeName.toLowerCase(),
        sku.toLowerCase(),
        rawItem.toLowerCase(),
        orderId.toLowerCase(),
        cleanSellingPrice,
        cleanSold,
        revenue,
      ].join('|');

      if (seenSignatures.has(signature)) {
        duplicatesRemoved++;
        continue;
      }
      seenSignatures.add(signature);

      const storeId = `store-${storeName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
      if (!storeRegistry.has(storeId)) {
        storeRegistry.set(storeId, {
          id: storeId,
          name: storeName,
          fileName,
          sheetName: sheet.sheetName,
          fileSize,
          uploadedAt: new Date().toISOString(),
          rowCount: 0,
        });
      }
      storeRegistry.get(storeId).rowCount += 1;

      allRecords.push({
        id: `${storeId}-${sheet.sheetName}-${r}-${sku}`,
        storeId,
        store: storeName,
        date,
        orderId,
        sku,
        item: rawItem,
        category,
        sellingPrice: cleanSellingPrice,
        purchasePrice: cleanPurchasePrice,
        hasPurchasePrice,
        sold: cleanSold,
        unsold,
        stock,
        hasStock,
        revenue,
        purchaseCost,
        profit,
        hasCostData,
        sourceFile: fileName,
        sheetName: sheet.sheetName,
      });

      parsedRowCount++;
    }

    sheetReports.push({
      sheetName: sheet.sheetName,
      headers: sheet.headers,
      mapping: cleanMapping,
      recognizedFields,
      missingRequired,
      missingOptional,
      parsedRowCount,
      invalidRowCount,
      duplicatesRemoved,
      emptyCellsHandled,
      rowWarnings,
    });
  }

  if (allRecords.length === 0) {
    const firstSheet = sheetReports[0];
    const missingHint =
      firstSheet?.missingRequired?.length > 0
        ? ` Missing required columns: ${firstSheet.missingRequired.join(', ')}.`
        : '';
    throw new Error(
      `No valid retail product rows could be extracted from "${fileName}".${missingHint}`
    );
  }

  const primarySheet = sheets[0];
  const primaryReport = sheetReports[0];
  const totalDuplicatesRemoved = sheetReports.reduce((acc, s) => acc + s.duplicatesRemoved, 0);
  const totalEmptyHandled = sheetReports.reduce((acc, s) => acc + s.emptyCellsHandled, 0);
  const hasCostData = allRecords.some((r) => r.hasCostData);
  const hasStockData = allRecords.some((r) => r.hasStock);
  const hasDateData = allRecords.some((r) => Boolean(r.date));
  const hasOrderIdData = allRecords.some((r) => Boolean(r.orderId));

  const warnings = [...sheetReports.flatMap((s) => s.rowWarnings)];
  if (!hasCostData) {
    warnings.push(
      'Purchase Price was not mapped or has no numeric values — Gross Profit, Purchase Cost, and Margin % are withheld rather than invented.'
    );
  }
  if (!hasStockData) {
    warnings.push(
      'Remaining Stock / Unsold Inventory was not mapped — inventory & restock alerts are disabled for this dataset.'
    );
  }
  if (!hasDateData) {
    warnings.push('Date column was not mapped — time-series charts and period comparisons are unavailable.');
  }
  if (totalDuplicatesRemoved > 0) {
    warnings.push(
      `Removed ${totalDuplicatesRemoved} duplicate record(s) to prevent double-counting revenue and units sold.`
    );
  }
  if (totalEmptyHandled > 0) {
    warnings.push(`Safely handled ${totalEmptyHandled} empty cell(s) without inventing values.`);
  }

  const dates = allRecords.map((r) => r.date).filter(Boolean).sort();

  return {
    fileName,
    fileSize,
    sheetName: primarySheet.sheetName,
    headers: primarySheet.headers,
    columnMapping: primaryReport.mapping,
    stores: Array.from(storeRegistry.values()),
    records: allRecords,
    previewHeaders: primarySheet.headers,
    previewRows: primarySheet.sampleRows,
    rawRows: primarySheet.rawRows.slice(0, 5000),
    validation: {
      recognizedColumns: primaryReport.recognizedFields,
      missingRequired: primaryReport.missingRequired,
      missingOptional: primaryReport.missingOptional,
      totalRowsParsed: allRecords.length,
      invalidRowCount: sheetReports.reduce((acc, s) => acc + s.invalidRowCount, 0),
      duplicatesRemoved: totalDuplicatesRemoved,
      emptyCellsHandled: totalEmptyHandled,
      warnings,
      hasCostData,
      hasStockData,
      hasDateData,
      hasOrderIdData,
      dateRange: {
        min: dates[0] || '',
        max: dates[dates.length - 1] || '',
      },
    },
  };
}

export async function parseRetailWorkbook(file, options = {}) {
  const preview = await previewRetailWorkbook(file);
  const customMappings = options.columnMapping ? { default: options.columnMapping } : {};
  return parseWorkbookWithMapping(preview, customMappings, options);
}
