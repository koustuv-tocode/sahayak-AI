import { Router } from 'express';
import * as XLSX from 'xlsx';
import PDFDocument from 'pdfkit';
import { analyzeSalesRecords } from '../services/salesAnalysisService.js';
import { getDatasetById, getSalesRecords } from '../services/dataStore.js';
import { resolveAuthorizedRetailerScope } from '../middleware/authMiddleware.js';
import { sanitizeRowForExport } from '../middleware/securityMiddleware.js';

const router = Router();

function fmtMoney(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return 'N/A';
  return `$${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtInt(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return 'N/A';
  return Number(n).toLocaleString('en-US');
}

function safeFileSlug(name) {
  return String(name || 'RetailMind')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48) || 'RetailMind';
}

async function resolveReportData(req) {
  const {
    datasetId,
    retailerId,
    records = [],
    filters = {},
    retailerName = 'RetailMind Retailer',
    aiSummary = '',
  } = req.body || {};

  let resolvedRecords = Array.isArray(records) ? records : [];
  let resolvedName = String(retailerName || 'RetailMind Retailer').trim();

  if (datasetId || (req.user?.isAuthenticated && resolvedRecords.length === 0)) {
    if (!req.user?.isAuthenticated) {
      return { ok: false, status: 401, error: 'Authentication required to export saved retailer reports.' };
    }
    const scope = await resolveAuthorizedRetailerScope(req, retailerId, { allowAll: true });
    if (!scope.ok) return scope;

    if (datasetId && datasetId !== 'ALL') {
      const ds = await getDatasetById(datasetId, { includeRecords: true });
      if (!ds || !scope.retailerIds.includes(ds.retailerId)) {
        return { ok: false, status: 404, error: 'Dataset not found.' };
      }
      resolvedRecords = ds.records || [];
      resolvedName = ds.storeName || resolvedName;
    } else if (scope.retailerIds.length > 0) {
      resolvedRecords = await getSalesRecords({ retailerIds: scope.retailerIds });
      resolvedName = scope.retailer?.shopName || req.user.storeName || resolvedName;
    }
  }

  const analysis = analyzeSalesRecords(resolvedRecords, filters || {});
  const dateRangeLabel =
    filters?.startDate || filters?.endDate
      ? `${filters.startDate || 'Start'} to ${filters.endDate || 'Present'}`
      : analysis.kpis.dateRange?.min
      ? `${analysis.kpis.dateRange.min} to ${analysis.kpis.dateRange.max}`
      : 'All Dates';

  return {
    ok: true,
    retailerName: resolvedName,
    reportDate: new Date().toISOString().slice(0, 10),
    dateRangeLabel,
    filters: filters || {},
    aiSummary: String(aiSummary || '').trim(),
    analysis,
  };
}

router.post('/excel', async (req, res, next) => {
  try {
    const data = await resolveReportData(req);
    if (!data.ok) return res.status(data.status).json({ error: data.error });

    const { analysis, retailerName, reportDate, dateRangeLabel, filters, aiSummary } = data;
    const wb = XLSX.utils.book_new();

    const summarySheet = XLSX.utils.json_to_sheet([
      sanitizeRowForExport({
        Retailer: retailerName,
        'Report Date': reportDate,
        'Date Range': dateRangeLabel,
        'Store Filter': filters.store || 'ALL',
        'Category Filter': filters.category || 'ALL',
        'Total Units Sold': analysis.kpis.totalUnitsSold,
        'Total Revenue': analysis.kpis.totalRevenue,
        'Total Purchase Cost': analysis.kpis.hasCostData ? analysis.kpis.totalPurchaseCost : 'N/A (Cost Missing)',
        'Gross Profit': analysis.kpis.hasCostData ? analysis.kpis.grossProfit : 'N/A (Cost Missing)',
        'Profit Margin %': analysis.kpis.hasCostData ? analysis.kpis.profitMarginPct : 'N/A',
        'Avg Selling Price': analysis.kpis.avgSellingPrice,
        'Avg Order Value': analysis.kpis.avgOrderValue ?? 'N/A',
        'Unique Products': analysis.kpis.uniqueProducts,
        'Available Stock': analysis.kpis.hasStockData ? analysis.kpis.availableStock : 'N/A (Stock Missing)',
        'Best-Selling Product': analysis.performance.bestSellingProduct?.item || 'N/A',
        'Top Profit Product': analysis.performance.highestProfitProduct?.item || 'N/A',
      }),
    ]);
    XLSX.utils.book_append_sheet(wb, summarySheet, 'Executive_Summary');

    const productSheet = XLSX.utils.json_to_sheet(
      analysis.products.map((p) =>
        sanitizeRowForExport({
          SKU: p.sku,
          'Product Name': p.item,
          Category: p.category,
          'Units Sold': p.sold,
          'Avg Selling Price': p.avgSellingPrice,
          'Avg Purchase Price': p.avgPurchasePrice ?? 'N/A',
          Revenue: p.revenue,
          'Purchase Cost': p.purchaseCost ?? 'N/A',
          'Gross Profit': p.profit ?? 'N/A',
          'Margin %': p.marginPct ?? 'N/A',
          'Remaining Stock': p.availableStock ?? 'N/A',
          'Suggested Restock Qty': p.suggestedRestockQty || 0,
        })
      )
    );
    XLSX.utils.book_append_sheet(wb, productSheet, 'Product_Performance');

    const categorySheet = XLSX.utils.json_to_sheet(
      analysis.categories.map((c) =>
        sanitizeRowForExport({
          Category: c.category,
          'Unique Products': c.productCount,
          'Units Sold': c.sold,
          Revenue: c.revenue,
          'Purchase Cost': c.purchaseCost ?? 'N/A',
          'Gross Profit': c.profit ?? 'N/A',
          'Margin %': c.marginPct ?? 'N/A',
        })
      )
    );
    XLSX.utils.book_append_sheet(wb, categorySheet, 'Category_Breakdown');

    const inventorySheet = XLSX.utils.json_to_sheet(
      (analysis.restockRecommendations || []).map((r) =>
        sanitizeRowForExport({
          SKU: r.sku,
          'Product Name': r.item,
          Category: r.category,
          'Units Sold': r.sold,
          'Daily Velocity': r.dailyVelocity,
          'Remaining Stock': r.availableStock ?? 'N/A',
          'Suggested Restock Qty': r.suggestedRestockQty,
        })
      )
    );
    XLSX.utils.book_append_sheet(wb, inventorySheet, 'Inventory_Restock');

    const insightRows = analysis.insights.map((ins) =>
      sanitizeRowForExport({
        Classification: ins.type === 'fact' ? 'Measured Fact' : 'AI Recommendation',
        Severity: ins.severity,
        Title: ins.title,
        Details: ins.description,
        Metric: ins.metricBadge,
      })
    );
    if (aiSummary) {
      insightRows.unshift(
        sanitizeRowForExport({
          Classification: 'AI Executive Brief',
          Severity: 'info',
          Title: 'AI Recommendations Summary',
          Details: aiSummary,
          Metric: 'AI',
        })
      );
    }
    const insightsSheet = XLSX.utils.json_to_sheet(insightRows);
    XLSX.utils.book_append_sheet(wb, insightsSheet, 'Insights_Recommendations');

    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const fileName = `${safeFileSlug(retailerName)}_Sales_Report_${reportDate}.xlsx`;
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    return res.send(buffer);
  } catch (err) {
    return next(err);
  }
});

function drawSimpleBarChart(doc, title, items, { x = 48, width = 500, maxBars = 6, color = '#2563eb' } = {}) {
  if (!items || !items.length) return;
  const subset = items.slice(0, maxBars);
  const maxVal = Math.max(...subset.map((i) => Number(i.value) || 0), 1);

  if (doc.y > 620) doc.addPage();
  doc.moveDown(0.6);
  doc.fontSize(11).font('Helvetica-Bold').fillColor('#0f172a').text(title, x, doc.y);
  doc.moveDown(0.4);

  const labelWidth = 175;
  const barAreaWidth = width - labelWidth - 85;
  const barHeight = 14;
  const rowGap = 22;

  for (const item of subset) {
    if (doc.y > 740) doc.addPage();
    const y = doc.y;
    const val = Math.max(0, Number(item.value) || 0);
    const barW = Math.max(2, (val / maxVal) * barAreaWidth);

    doc.fontSize(8.5).font('Helvetica').fillColor('#334155')
      .text(String(item.label).slice(0, 30), x, y + 2, { width: labelWidth - 8, lineBreak: false });

    doc.roundedRect(x + labelWidth, y + 1, barAreaWidth, barHeight, 3).fill('#e2e8f0');
    doc.roundedRect(x + labelWidth, y + 1, barW, barHeight, 3).fill(color);

    doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#0f172a')
      .text(item.displayValue, x + labelWidth + barAreaWidth + 8, y + 2, { width: 75, lineBreak: false });

    doc.y = y + rowGap;
  }
}

router.post('/pdf', async (req, res, next) => {
  try {
    const data = await resolveReportData(req);
    if (!data.ok) return res.status(data.status).json({ error: data.error });

    const { analysis, retailerName, reportDate, dateRangeLabel, aiSummary } = data;
    const { kpis, products, categories, restockRecommendations, insights } = analysis;
    const fileName = `${safeFileSlug(retailerName)}_Sales_Report_${reportDate}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);

    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    doc.pipe(res);

    // Header banner
    doc.rect(0, 0, doc.page.width, 96).fill('#0A192F');
    doc.fillColor('#60a5fa').fontSize(9.5).font('Helvetica-Bold').text('RETAILMIND AI · ANALYTICS REPORT', 48, 26);
    doc.fillColor('#ffffff').fontSize(20).font('Helvetica-Bold').text(retailerName, 48, 42);
    doc.fillColor('#cbd5e1').fontSize(9).font('Helvetica')
      .text(`Report Date: ${reportDate}   |   Date Range: ${dateRangeLabel}`, 48, 70);

    doc.y = 118;

    // Executive KPI Grid
    doc.fillColor('#0f172a').fontSize(12).font('Helvetica-Bold').text('Executive Summary', 48, doc.y);
    doc.moveDown(0.5);

    const kpiCards = [
      { label: 'Total Revenue', value: fmtMoney(kpis.totalRevenue) },
      { label: 'Units Sold', value: fmtInt(kpis.totalUnitsSold) },
      { label: 'Gross Profit', value: kpis.hasCostData ? fmtMoney(kpis.grossProfit) : 'N/A (No Cost)' },
      { label: 'Profit Margin', value: kpis.hasCostData ? `${kpis.profitMarginPct}%` : 'N/A' },
      { label: 'Unique Products', value: fmtInt(kpis.uniqueProducts) },
      { label: 'Available Stock', value: kpis.hasStockData ? fmtInt(kpis.availableStock) : 'N/A' },
    ];

    const cardW = 160;
    const cardH = 50;
    const gap = 10;
    const startY = doc.y;

    kpiCards.forEach((card, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const cx = 48 + col * (cardW + gap);
      const cy = startY + row * (cardH + gap);
      doc.roundedRect(cx, cy, cardW, cardH, 6).fillAndStroke('#f8fafc', '#e2e8f0');
      doc.fillColor('#64748b').fontSize(8).font('Helvetica-Bold').text(card.label.toUpperCase(), cx + 10, cy + 10);
      doc.fillColor('#0f172a').fontSize(13).font('Helvetica-Bold').text(card.value, cx + 10, cy + 25);
    });

    doc.y = startY + 2 * (cardH + gap) + 14;

    // Charts
    drawSimpleBarChart(
      doc,
      'Top Categories by Revenue',
      categories.map((c) => ({ label: c.category, value: c.revenue, displayValue: fmtMoney(c.revenue) })),
      { color: '#2563eb' }
    );

    drawSimpleBarChart(
      doc,
      'Top Products by Revenue',
      products.map((p) => ({ label: p.item, value: p.revenue, displayValue: fmtMoney(p.revenue) })),
      { color: '#7c3aed' }
    );

    // Product Performance Table
    if (doc.y > 560) doc.addPage();
    doc.moveDown(0.8);
    doc.fillColor('#0f172a').fontSize(12).font('Helvetica-Bold').text('Product Performance (Top 12)', 48, doc.y);
    doc.moveDown(0.4);

    const colX = [48, 220, 290, 345, 420, 490];
    const headerY = doc.y;
    doc.rect(48, headerY, 500, 18).fill('#eff6ff');
    doc.fillColor('#1e3a8a').fontSize(8).font('Helvetica-Bold');
    doc.text('Product', colX[0] + 4, headerY + 5);
    doc.text('Category', colX[1], headerY + 5);
    doc.text('Units', colX[2], headerY + 5);
    doc.text('Revenue', colX[3], headerY + 5);
    doc.text('Profit', colX[4], headerY + 5);
    doc.text('Margin', colX[5], headerY + 5);
    doc.y = headerY + 22;

    for (const p of products.slice(0, 12)) {
      if (doc.y > 750) doc.addPage();
      const ry = doc.y;
      doc.fillColor('#334155').fontSize(8).font('Helvetica');
      doc.text(String(p.item).slice(0, 30), colX[0] + 4, ry, { width: 165, lineBreak: false });
      doc.text(String(p.category).slice(0, 13), colX[1], ry, { width: 65, lineBreak: false });
      doc.text(fmtInt(p.sold), colX[2], ry, { width: 50, lineBreak: false });
      doc.text(fmtMoney(p.revenue), colX[3], ry, { width: 70, lineBreak: false });
      doc.text(p.hasCostData ? fmtMoney(p.profit) : 'N/A', colX[4], ry, { width: 65, lineBreak: false });
      doc.text(p.marginPct !== null ? `${p.marginPct}%` : 'N/A', colX[5], ry, { width: 50, lineBreak: false });
      doc.y = ry + 15;
    }

    // Inventory Restock Alerts
    if (kpis.hasStockData && restockRecommendations.length > 0) {
      if (doc.y > 640) doc.addPage();
      doc.moveDown(0.8);
      doc.fillColor('#0f172a').fontSize(12).font('Helvetica-Bold').text('Inventory & Restock Recommendations', 48, doc.y);
      doc.moveDown(0.35);
      for (const r of restockRecommendations.slice(0, 8)) {
        if (doc.y > 750) doc.addPage();
        doc.fillColor('#334155').fontSize(8.5).font('Helvetica')
          .text(`• ${r.item}: ${fmtInt(r.availableStock)} remaining vs. ${fmtInt(r.sold)} sold — suggested restock: +${fmtInt(r.suggestedRestockQty)} units`, 54, doc.y);
        doc.moveDown(0.2);
      }
    }

    // AI Summary & Key Insights
    if (aiSummary || insights.length > 0) {
      if (doc.y > 640) doc.addPage();
      doc.moveDown(0.8);
      doc.fillColor('#0f172a').fontSize(12).font('Helvetica-Bold').text('Insights & AI Recommendations', 48, doc.y);
      doc.moveDown(0.35);

      if (aiSummary) {
        doc.fillColor('#1e293b').fontSize(9).font('Helvetica-Bold').text('AI Executive Brief:', 54, doc.y);
        doc.fillColor('#334155').fontSize(8.5).font('Helvetica').text(aiSummary, 54, doc.y + 2, { width: 490 });
        doc.moveDown(0.5);
      }

      for (const ins of insights.slice(0, 6)) {
        if (doc.y > 740) doc.addPage();
        const tag = ins.type === 'fact' ? '[Measured Fact]' : '[Recommendation]';
        doc.fillColor(ins.type === 'fact' ? '#1d4ed8' : '#6d28d9').fontSize(8.5).font('Helvetica-Bold')
          .text(`${tag} ${ins.title}`, 54, doc.y);
        doc.fillColor('#475569').fontSize(8).font('Helvetica')
          .text(ins.description, 54, doc.y + 1, { width: 490 });
        doc.moveDown(0.3);
      }
    }

    doc.end();
  } catch (err) {
    if (!res.headersSent) return next(err);
  }
});

export default router;
