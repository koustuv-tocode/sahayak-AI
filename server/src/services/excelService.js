import crypto from 'crypto';
import * as XLSX from 'xlsx';

export const ALLOWED_EXTENSIONS = ['.xlsx', '.xls', '.csv'];
export const ALLOWED_MIME_TYPES = [
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'application/msexcel',
  'application/x-msexcel',
  'application/x-ms-excel',
  'application/x-excel',
  'application/xls',
  'application/x-xls',
  'text/csv',
  'application/csv',
  'text/x-csv',
  'text/plain',
  'application/octet-stream',
];

export function computeFileHash(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function validateMimeType(mimeType, fileName = '') {
  if (!mimeType) return validateFileExtension(fileName);
  const lower = String(mimeType).toLowerCase().split(';')[0].trim();
  if (ALLOWED_MIME_TYPES.includes(lower)) return true;
  // Allow browser ambiguity only if extension is strictly valid
  if (validateFileExtension(fileName) && (lower.includes('sheet') || lower.includes('excel') || lower.includes('csv'))) {
    return true;
  }
  return false;
}

export function normalizeProductName(value) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ');
}

export function normalizeCategory(value) {
  const cleaned = String(value ?? '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'General Retail';
  return cleaned
    .toLowerCase()
    .replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
}

export function extractUnitSize(text) {
  const str = String(text ?? '');
  const match = str.match(
    /\b(\d+(?:\.\d+)?\s*(?:ml|l|ltr|litre|liter|g|gm|gms|gram|grams|kg|kgs|oz|lb|lbs|pack|pcs|pc|units?|ct|box|pair|pairs|cm|mm|m|inch|in))\b/i
  );
  if (!match) return '';
  return match[1].toLowerCase().replace(/\s+/g, '').replace(/^(litre|liter|ltr)s?$/, 'l').replace(/^(gms|gram|grams)$/, 'g');
}

export function normalizeComparisonKey(name, unitSize = '') {
  const base = String(name || '')
    .toLowerCase()
    .replace(/\b\d+(?:\.\d+)?\s*(?:ml|l|ltr|litre|liter|g|gm|gms|gram|grams|kg|kgs|oz|lb|lbs|pack|pcs|pc|units?|ct|box|pair|pairs)\b/gi, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  const unit = String(unitSize || extractUnitSize(name) || '').toLowerCase().replace(/\s+/g, '');
  return unit ? `${base}::${unit}` : base;
}

export const STANDARD_SCHEMA_FIELDS = [
  { key: 'store', label: 'Retailer / Shop Name', required: false },
  { key: 'sku', label: 'Product ID / SKU', required: false },
  { key: 'item', label: 'Product Name', required: true },
  { key: 'category', label: 'Category', required: false },
  { key: 'unitSize', label: 'Unit / Package Size', required: false },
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

export const COLUMN_ALIASES = {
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
  unitSize: [
    'unit size', 'unit_size', 'package size', 'package_size', 'pack size', 'pack_size',
    'unit', 'uom', 'size', 'weight', 'volume', 'net weight', 'variant',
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

export function validateFileExtension(fileName) {
  const lower = String(fileName || '').toLowerCase();
  return ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function normalizeHeader(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\r\n]+/g, ' ')
    .replace(/[^a-z0-9\s_]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseNumeric(value) {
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

export function parseDateValue(value) {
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
    // Treat DD/MM/YYYY when first part > 12, else MM/DD/YYYY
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

function cleanStoreNameFromFile(fileName, sheetName = '', totalSheets = 1) {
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

export function detectHeaderRow(matrix) {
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

export function autoMapColumns(headers) {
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

export function resolveMappingIndices(headers, customMapping = null) {
  const auto = autoMapColumns(headers);
  if (!customMapping || typeof customMapping !== 'object') {
    return auto;
  }

  const resolved = {};
  for (const field of STANDARD_SCHEMA_FIELDS.map((f) => f.key)) {
    const val = customMapping[field];
    if (val === null || val === '' || val === undefined || val === -1) {
      continue;
    }
    if (typeof val === 'number' && val >= 0 && val < headers.length) {
      resolved[field] = val;
    } else if (typeof val === 'string') {
      const idx = headers.findIndex((h) => h === val || normalizeHeader(h) === normalizeHeader(val));
      if (idx !== -1) resolved[field] = idx;
    }
  }

  return Object.keys(resolved).length > 0 ? resolved : auto;
}

function serializeCell(val) {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  return val ?? '';
}

export function previewSpreadsheetBuffer(buffer, fileName) {
  if (!validateFileExtension(fileName)) {
    throw new Error(`Unsupported file format for "${fileName}". Use .xlsx, .xls, or .csv.`);
  }

  const wb = XLSX.read(buffer, { type: 'buffer', cellDates: true });
  if (!wb.SheetNames.length) {
    throw new Error('Spreadsheet contains no readable sheets.');
  }

  const sheetName = wb.SheetNames[0];
  const matrix = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: '' });
  if (matrix.length < 2) {
    throw new Error('Spreadsheet must include a header row and at least one data row.');
  }

  const headerRowIdx = detectHeaderRow(matrix);
  const headers = matrix[headerRowIdx].map((h, i) => String(h ?? '').trim() || `Column_${i + 1}`);
  const suggestedMapping = autoMapColumns(headers);
  const dataRows = matrix
    .slice(headerRowIdx + 1)
    .filter((row) => Array.isArray(row) && row.some((c) => String(c ?? '').trim() !== ''))
    .map((row) => headers.map((_, idx) => serializeCell(row[idx])));

  const missingRequired = STANDARD_SCHEMA_FIELDS.filter(
    (f) => f.required && suggestedMapping[f.key] === undefined
  ).map((f) => f.label);

  const missingOptional = STANDARD_SCHEMA_FIELDS.filter(
    (f) => !f.required && suggestedMapping[f.key] === undefined
  ).map((f) => f.label);

  return {
    fileName,
    sheetNames: wb.SheetNames,
    sheetName,
    headers,
    sampleRows: dataRows.slice(0, 25),
    totalDataRows: dataRows.length,
    suggestedMapping,
    missingRequired,
    missingOptional,
  };
}

export function parseRowsWithMapping({
  headers,
  rawRows,
  mapping,
  fileName = 'Uploaded_Dataset.xlsx',
  sheetName = 'Sheet1',
  totalSheets = 1,
  explicitStoreName = '',
  defaultDate = '',
}) {
  const resolvedMapping = resolveMappingIndices(headers, mapping);
  const fallbackStore =
    String(explicitStoreName || '').trim() ||
    cleanStoreNameFromFile(fileName, sheetName, totalSheets);

  const recognizedColumns = Object.keys(resolvedMapping);
  const missingColumns = STANDARD_SCHEMA_FIELDS.filter(
    (f) => f.required && resolvedMapping[f.key] === undefined
  ).map((f) => f.label);
  const missingOptionalColumns = STANDARD_SCHEMA_FIELDS.filter(
    (f) => !f.required && resolvedMapping[f.key] === undefined
  ).map((f) => f.label);

  const records = [];
  const seenSignatures = new Set();
  const warnings = [];
  const invalidRows = [];
  let duplicatesRemoved = 0;
  let emptyCellsHandled = 0;
  let invalidRowCount = 0;

  const pushInvalidRow = (rowNumber, reason, rowArr) => {
    invalidRowCount++;
    if (invalidRows.length < 100) {
      const rawValues = {};
      headers.forEach((h, i) => {
        if (rowArr[i] !== '' && rowArr[i] !== undefined) rawValues[h] = rowArr[i];
      });
      invalidRows.push({ rowNumber, reason, rawValues });
    }
    if (warnings.length < 8) {
      warnings.push(`Row ${rowNumber}: ${reason}`);
    }
  };

  for (let r = 0; r < rawRows.length; r++) {
    const row = rawRows[r];
    const rowNum = r + 1;
    if (!Array.isArray(row) || row.every((c) => String(c ?? '').trim() === '')) continue;

    const rawItem =
      resolvedMapping.item !== undefined ? normalizeProductName(row[resolvedMapping.item]) : '';

    if (!rawItem) {
      pushInvalidRow(rowNum, 'Missing required Product Name.', row);
      continue;
    }
    if (/^(total|grand total|subtotal|summary)$/i.test(rawItem)) {
      continue;
    }

    // Track empty cells on mapped columns
    for (const colIdx of Object.values(resolvedMapping)) {
      if (row[colIdx] === '' || row[colIdx] === null || row[colIdx] === undefined) {
        emptyCellsHandled++;
      }
    }

    const sku =
      resolvedMapping.sku !== undefined && String(row[resolvedMapping.sku] ?? '').trim()
        ? String(row[resolvedMapping.sku]).trim()
        : rawItem
            .toUpperCase()
            .replace(/[^A-Z0-9]+/g, '-')
            .replace(/^-|-$/g, '')
            .slice(0, 14) || `SKU-${rowNum}`;

    const category =
      resolvedMapping.category !== undefined && String(row[resolvedMapping.category] ?? '').trim()
        ? normalizeCategory(row[resolvedMapping.category])
        : 'General Retail';

    const unitSizeRaw =
      resolvedMapping.unitSize !== undefined && String(row[resolvedMapping.unitSize] ?? '').trim()
        ? String(row[resolvedMapping.unitSize]).trim().toLowerCase()
        : '';
    const unitSize = unitSizeRaw || extractUnitSize(rawItem);
    const normalizedKey = normalizeComparisonKey(rawItem, unitSize);

    const store =
      resolvedMapping.store !== undefined && String(row[resolvedMapping.store] ?? '').trim()
        ? String(row[resolvedMapping.store]).trim()
        : fallbackStore;

    const orderId =
      resolvedMapping.orderId !== undefined && String(row[resolvedMapping.orderId] ?? '').trim()
        ? String(row[resolvedMapping.orderId]).trim()
        : '';

    const rawDateCell = resolvedMapping.date !== undefined ? row[resolvedMapping.date] : '';
    const parsedDate = resolvedMapping.date !== undefined ? parseDateValue(rawDateCell) : '';
    if (resolvedMapping.date !== undefined && String(rawDateCell ?? '').trim() !== '' && !parsedDate) {
      if (warnings.length < 8) {
        warnings.push(`Row ${rowNum}: Unrecognized date value "${rawDateCell}" for "${rawItem}".`);
      }
    }
    const date = parsedDate || defaultDate || '';

    const rawSoldStr = resolvedMapping.sold !== undefined ? String(row[resolvedMapping.sold] ?? '').trim() : '';
    const rawSellStr = resolvedMapping.sellingPrice !== undefined ? String(row[resolvedMapping.sellingPrice] ?? '').trim() : '';
    const rawPurchaseStr = resolvedMapping.purchasePrice !== undefined ? String(row[resolvedMapping.purchasePrice] ?? '').trim() : '';
    const rawStockStr = resolvedMapping.stock !== undefined ? String(row[resolvedMapping.stock] ?? '').trim() : '';

    let sold = resolvedMapping.sold !== undefined ? parseNumeric(row[resolvedMapping.sold]) : NaN;
    let sellingPrice =
      resolvedMapping.sellingPrice !== undefined
        ? parseNumeric(row[resolvedMapping.sellingPrice])
        : NaN;
    let purchasePrice =
      resolvedMapping.purchasePrice !== undefined
        ? parseNumeric(row[resolvedMapping.purchasePrice])
        : NaN;
    let revenueCol =
      resolvedMapping.revenue !== undefined ? parseNumeric(row[resolvedMapping.revenue]) : NaN;
    let profitCol =
      resolvedMapping.profit !== undefined ? parseNumeric(row[resolvedMapping.profit]) : NaN;
    const stockCol =
      resolvedMapping.stock !== undefined ? parseNumeric(row[resolvedMapping.stock]) : NaN;
    const unsoldCol =
      resolvedMapping.unsold !== undefined ? parseNumeric(row[resolvedMapping.unsold]) : NaN;

    // Flag explicitly non-numeric text values in numeric columns instead of silently coercing
    if (rawSoldStr && Number.isNaN(sold)) {
      pushInvalidRow(rowNum, `Invalid non-numeric Quantity Sold "${rawSoldStr}" for "${rawItem}".`, row);
      continue;
    }
    if (rawSellStr && Number.isNaN(sellingPrice)) {
      pushInvalidRow(rowNum, `Invalid non-numeric Selling Price "${rawSellStr}" for "${rawItem}".`, row);
      continue;
    }
    if (rawPurchaseStr && Number.isNaN(purchasePrice) && warnings.length < 8) {
      warnings.push(`Row ${rowNum}: Non-numeric Purchase Price "${rawPurchaseStr}" ignored for "${rawItem}".`);
    }
    if (rawStockStr && Number.isNaN(stockCol) && warnings.length < 8) {
      warnings.push(`Row ${rowNum}: Non-numeric Stock "${rawStockStr}" ignored for "${rawItem}".`);
    }

    // Derive sold or sellingPrice only when one is missing and Total Revenue is provided
    if (Number.isNaN(sold) && !Number.isNaN(revenueCol) && !Number.isNaN(sellingPrice) && sellingPrice > 0) {
      sold = Math.round(revenueCol / sellingPrice);
    }
    if (Number.isNaN(sellingPrice) && !Number.isNaN(revenueCol) && !Number.isNaN(sold) && sold > 0) {
      sellingPrice = Number((revenueCol / sold).toFixed(2));
    }

    if (Number.isNaN(sold)) sold = 0;
    if (Number.isNaN(sellingPrice)) sellingPrice = 0;

    if (sold < 0 || sellingPrice < 0) {
      pushInvalidRow(rowNum, `Negative quantity sold (${sold}) or selling price (${sellingPrice}) for "${rawItem}".`, row);
      continue;
    }

    const cleanSold = Math.round(sold);
    const cleanSellingPrice = Number(sellingPrice.toFixed(2));

    // Exact formula: Revenue = Selling Price * Quantity Sold (fallback to revenueCol if price wasn't separate)
    const revenue =
      cleanSellingPrice > 0 || cleanSold === 0
        ? Number((cleanSellingPrice * cleanSold).toFixed(2))
        : !Number.isNaN(revenueCol)
        ? Number(revenueCol.toFixed(2))
        : 0;

    // Do NOT calculate profit or invent cost if purchase price is missing (unless explicit profit column exists)
    const hasPurchasePrice = !Number.isNaN(purchasePrice) && purchasePrice >= 0;
    let cleanPurchasePrice = null;
    let purchaseCost = null;
    let profit = null;
    let hasCostData = false;

    if (hasPurchasePrice) {
      cleanPurchasePrice = Number(purchasePrice.toFixed(2));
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
    const unsold = !Number.isNaN(unsoldCol)
      ? Math.max(0, Math.round(unsoldCol))
      : stock;

    // Duplicate transaction guard
    const signature = [
      date,
      store.toLowerCase(),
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

    records.push({
      store,
      date,
      orderId,
      sku,
      item: rawItem,
      normalizedKey,
      unitSize,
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
      sheetName,
    });
  }

  const hasPurchasePriceData = records.some((r) => r.hasCostData);
  const hasStockData = records.some((r) => r.hasStock);
  const hasDateData = records.some((r) => Boolean(r.date));
  const hasOrderIdData = records.some((r) => Boolean(r.orderId));

  if (!hasPurchasePriceData) {
    warnings.push(
      'Purchase Price column was not found or has no numeric values — Gross Profit, Purchase Cost, and Profit Margin are withheld instead of estimated.'
    );
  }
  if (!hasStockData) {
    warnings.push(
      'Remaining Stock / Unsold Inventory column was not supplied — inventory stock alerts are disabled for this dataset.'
    );
  }
  if (!hasDateData) {
    warnings.push(
      'Date column was not detected — time-series trend charts and period comparisons require a valid Date column.'
    );
  }
  if (duplicatesRemoved > 0) {
    warnings.push(
      `Removed ${duplicatesRemoved} exact duplicate record(s) to prevent double-counting revenue and units sold.`
    );
  }
  if (emptyCellsHandled > 0) {
    warnings.push(`Safely handled ${emptyCellsHandled} empty cell(s) without inventing missing prices or stock.`);
  }

  const dates = records.map((r) => r.date).filter(Boolean).sort();

  return {
    fileName,
    sheetName,
    storeName: fallbackStore,
    headers,
    columnMapping: resolvedMapping,
    recognizedColumns,
    missingColumns,
    missingOptionalColumns,
    duplicatesRemoved,
    emptyCellsHandled,
    invalidRowCount,
    invalidRows,
    warnings,
    hasPurchasePriceData,
    hasStockData,
    hasDateData,
    hasOrderIdData,
    dateRange: {
      min: dates[0] || '',
      max: dates[dates.length - 1] || '',
    },
    records,
  };
}

export function parseSpreadsheetBuffer(buffer, fileName, options = {}) {
  if (!validateFileExtension(fileName)) {
    throw new Error(`Unsupported file format for "${fileName}". Use .xlsx, .xls, or .csv.`);
  }

  const explicitStoreName =
    typeof options === 'string' ? options : options?.storeName || '';
  const customMapping =
    typeof options === 'object' ? options?.columnMapping || null : null;

  const wb = XLSX.read(buffer, { type: 'buffer', cellDates: true });
  if (!wb.SheetNames.length) {
    throw new Error('Spreadsheet contains no sheets.');
  }

  const sheetName = wb.SheetNames[0];
  const matrix = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: '' });
  if (matrix.length < 2) {
    throw new Error('Spreadsheet must include a header row and at least one data row.');
  }

  const headerRowIdx = detectHeaderRow(matrix);
  const headers = matrix[headerRowIdx].map((h, i) => String(h ?? '').trim() || `Column_${i + 1}`);
  const rawRows = matrix
    .slice(headerRowIdx + 1)
    .filter((row) => Array.isArray(row) && row.some((c) => String(c ?? '').trim() !== ''))
    .map((row) => headers.map((_, idx) => serializeCell(row[idx])));

  const parsed = parseRowsWithMapping({
    headers,
    rawRows,
    mapping: customMapping,
    fileName,
    sheetName,
    totalSheets: wb.SheetNames.length,
    explicitStoreName,
  });

  if (parsed.records.length === 0) {
    const missingHint =
      parsed.missingColumns.length > 0
        ? ` Missing required columns: ${parsed.missingColumns.join(', ')}.`
        : '';
    throw new Error(`No valid product rows could be extracted from "${fileName}".${missingHint}`);
  }

  return {
    ...parsed,
    previewRows: rawRows.slice(0, 25),
    rawRows: rawRows.slice(0, 5000),
  };
}
