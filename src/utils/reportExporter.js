import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatCurrency, formatExactCurrency, formatNumber } from './analyticsEngine';

export function exportSalesExcelReport({
  analytics,
  retailerName = 'RetailMind Retailer',
  filters = {},
  fileName = 'RetailMind_Sales_Analyser_Report.xlsx',
}) {
  const wb = XLSX.utils.book_new();
  const { kpis, performance, inventory, products, categories, stores, insights } = analytics;

  const dateRangeLabel =
    filters.startDate || filters.endDate
      ? `${filters.startDate || 'Start'} to ${filters.endDate || 'Present'}`
      : kpis.dateRange?.min
      ? `${kpis.dateRange.min} to ${kpis.dateRange.max}`
      : 'All Dates';

  const summarySheet = XLSX.utils.json_to_sheet([
    {
      'Retailer / Organization': retailerName,
      'Analysis Date Range': dateRangeLabel,
      'Store Filter': filters.store || 'ALL',
      'Category Filter': filters.category || 'ALL',
      'Product Filter': filters.product || 'ALL',
      'Total Units Sold': kpis.totalUnitsSold,
      'Total Revenue': kpis.totalRevenue,
      'Total Purchase Cost': kpis.hasCostData ? kpis.totalPurchaseCost : 'N/A (Missing Cost)',
      'Gross Profit': kpis.hasCostData ? kpis.grossProfit : 'N/A (Missing Cost)',
      'Profit Margin %': kpis.hasCostData ? kpis.profitMarginPct : 'N/A',
      'Avg Selling Price': kpis.avgSellingPrice,
      'Avg Order Value': kpis.avgOrderValue ?? 'N/A',
      'Total Entries': kpis.totalProducts,
      'Unique Products': kpis.uniqueProducts,
      'Available Stock': kpis.hasStockData ? kpis.availableStock : 'N/A (Missing Stock)',
      'Best-Selling Product': performance.bestSellingProduct?.item || 'N/A',
      'Top Revenue Product': performance.highestRevenueProduct?.item || 'N/A',
      'Top Profit Product': performance.highestProfitProduct?.item || 'N/A',
      'Most Popular Category': performance.mostPopularCategory?.category || 'N/A',
    },
  ]);
  XLSX.utils.book_append_sheet(wb, summarySheet, 'Executive_Summary');

  const productSheet = XLSX.utils.json_to_sheet(
    products.map((p) => ({
      SKU: p.sku,
      'Product Name': p.item,
      Category: p.category,
      'Avg Selling Price': p.avgSellingPrice,
      'Avg Purchase Price': p.avgPurchasePrice ?? 'N/A',
      'Units Sold': p.sold,
      Revenue: p.revenue,
      'Purchase Cost': p.purchaseCost ?? 'N/A',
      'Gross Profit': p.profit ?? 'N/A',
      'Margin %': p.marginPct ?? 'N/A',
      'Remaining Stock': p.availableStock ?? 'N/A',
      'Unsold Units': p.unsold ?? 'N/A',
      'Suggested Restock Qty': p.suggestedRestockQty || 0,
    }))
  );
  XLSX.utils.book_append_sheet(wb, productSheet, 'All_Products');

  const topSlowSheet = XLSX.utils.json_to_sheet([
    ...analytics.top10BestSelling.map((p, idx) => ({
      Group: 'Top 10 Best-Selling',
      Rank: idx + 1,
      SKU: p.sku,
      'Product Name': p.item,
      Category: p.category,
      'Units Sold': p.sold,
      Revenue: p.revenue,
      'Gross Profit': p.profit ?? 'N/A',
    })),
    ...analytics.bottom10SlowMoving.map((p, idx) => ({
      Group: 'Bottom 10 Slow-Moving',
      Rank: idx + 1,
      SKU: p.sku,
      'Product Name': p.item,
      Category: p.category,
      'Units Sold': p.sold,
      Revenue: p.revenue,
      'Gross Profit': p.profit ?? 'N/A',
    })),
  ]);
  XLSX.utils.book_append_sheet(wb, topSlowSheet, 'Top_and_Slow_Products');

  const categorySheet = XLSX.utils.json_to_sheet(
    categories.map((c) => ({
      Category: c.category,
      'Unique Products': c.productCount,
      'Units Sold': c.sold,
      Revenue: c.revenue,
      'Purchase Cost': c.purchaseCost ?? 'N/A',
      'Gross Profit': c.profit ?? 'N/A',
      'Margin %': c.marginPct ?? 'N/A',
    }))
  );
  XLSX.utils.book_append_sheet(wb, categorySheet, 'Category_Profit');

  const inventorySheet = XLSX.utils.json_to_sheet(
    (inventory.restockRecommendations || []).map((r) => ({
      SKU: r.sku,
      'Product Name': r.item,
      Category: r.category,
      'Units Sold': r.sold,
      'Daily Velocity': r.dailyVelocity,
      'Remaining Stock': r.availableStock ?? 'N/A',
      'Suggested Restock Qty': r.suggestedRestockQty,
      Assumption: inventory.restockAssumptions?.formula || '14-day target coverage',
    }))
  );
  XLSX.utils.book_append_sheet(wb, inventorySheet, 'Restock_Recommendations');

  if (stores.length > 0) {
    const storeSheet = XLSX.utils.json_to_sheet(
      stores.map((s) => ({
        'Store / Retailer': s.store,
        'Units Sold': s.sold,
        Revenue: s.revenue,
        'Purchase Cost': s.purchaseCost ?? 'N/A',
        'Gross Profit': s.profit ?? 'N/A',
        'Margin %': s.marginPct ?? 'N/A',
        'Available Stock': s.availableStock ?? 'N/A',
      }))
    );
    XLSX.utils.book_append_sheet(wb, storeSheet, 'Store_Breakdown');
  }

  const insightsSheet = XLSX.utils.json_to_sheet(
    insights.map((ins) => ({
      Classification: ins.type === 'fact' ? 'Measured Fact' : 'AI Recommendation',
      Severity: ins.severity,
      Title: ins.title,
      Description: ins.description,
      Metric: ins.metricBadge || '',
    }))
  );
  XLSX.utils.book_append_sheet(wb, insightsSheet, 'Insights_Recommendations');

  XLSX.writeFile(wb, fileName);
}

async function svgElementToPngDataUrl(containerEl) {
  if (!containerEl) return null;
  const svg = containerEl.querySelector('svg');
  if (!svg) return null;

  const rect = svg.getBoundingClientRect();
  const width = Math.max(400, Math.round(rect.width || 600));
  const height = Math.max(200, Math.round(rect.height || 260));

  const cloned = svg.cloneNode(true);
  cloned.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  cloned.setAttribute('width', String(width));
  cloned.setAttribute('height', String(height));

  const svgString = new XMLSerializer().serializeToString(cloned);
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = url;
    });

    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);
    return {
      dataUrl: canvas.toDataURL('image/png'),
      width,
      height,
    };
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function exportSalesPdfReport({
  analytics,
  retailerName = 'RetailMind Retailer',
  filters = {},
  chartContainers = [],
  aiNarrative = '',
  fileName = 'RetailMind_Sales_Analyser_Report.pdf',
}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const { kpis, performance, inventory, top10BestSelling, bottom10SlowMoving, insights } =
    analytics;

  const dateRangeLabel =
    filters.startDate || filters.endDate
      ? `${filters.startDate || 'Start'} to ${filters.endDate || 'Present'}`
      : kpis.dateRange?.min
      ? `${kpis.dateRange.min} to ${kpis.dateRange.max}`
      : 'All Dates';

  // Header Banner
  doc.setFillColor(10, 25, 47);
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('RetailMind AI — Retail Sales Analyser Report', 36, 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(191, 219, 254);
  doc.text(
    `Retailer: ${retailerName}  |  Date Range: ${dateRangeLabel}  |  Generated: ${new Date().toLocaleDateString()}`,
    36,
    56
  );
  doc.text(
    `Active Filters: Store=${filters.store || 'ALL'}, Category=${filters.category || 'ALL'}, Product=${filters.product || 'ALL'}`,
    36,
    72
  );

  // Executive KPI Summary Table
  let yPos = 108;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('1. Revenue, Sales & Profit Summary', 36, yPos);

  autoTable(doc, {
    startY: yPos + 10,
    head: [['Metric', 'Measured Value', 'Metric', 'Measured Value']],
    body: [
      [
        'Total Revenue',
        formatExactCurrency(kpis.totalRevenue),
        'Total Units Sold',
        formatNumber(kpis.totalUnitsSold),
      ],
      [
        'Total Purchase Cost',
        kpis.hasCostData ? formatExactCurrency(kpis.totalPurchaseCost) : 'N/A (Cost Missing)',
        'Gross Profit',
        kpis.hasCostData ? formatExactCurrency(kpis.grossProfit) : 'N/A (Cost Missing)',
      ],
      [
        'Profit Margin %',
        kpis.hasCostData ? `${kpis.profitMarginPct}%` : 'N/A',
        'Avg Selling Price',
        formatExactCurrency(kpis.avgSellingPrice),
      ],
      [
        'Unique Products',
        formatNumber(kpis.uniqueProducts),
        'Available Stock',
        kpis.hasStockData ? formatNumber(kpis.availableStock) : 'N/A (Stock Missing)',
      ],
    ],
    styles: { fontSize: 9, cellPadding: 6 },
    headStyles: { fillColor: [37, 99, 235], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 36, right: 36 },
  });

  yPos = doc.lastAutoTable.finalY + 20;

  // Embedded Charts (captured live from Recharts SVGs)
  const capturedCharts = [];
  for (const item of chartContainers) {
    const img = await svgElementToPngDataUrl(item.element);
    if (img) capturedCharts.push({ title: item.title, ...img });
  }

  if (capturedCharts.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text('2. Visual Analytics Charts', 36, yPos);
    yPos += 14;

    for (const chart of capturedCharts) {
      const targetWidth = pageWidth - 72;
      const targetHeight = Math.min(185, (chart.height / chart.width) * targetWidth);
      if (yPos + targetHeight + 30 > 790) {
        doc.addPage();
        yPos = 42;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(51, 65, 85);
      doc.text(chart.title, 36, yPos);
      yPos += 8;
      doc.addImage(chart.dataUrl, 'PNG', 36, yPos, targetWidth, targetHeight);
      yPos += targetHeight + 18;
    }
  }

  // Top Performing Products
  if (yPos > 650) {
    doc.addPage();
    yPos = 42;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text('3. Top 10 Best-Selling Products', 36, yPos);

  autoTable(doc, {
    startY: yPos + 10,
    head: [['#', 'Product Name', 'Category', 'Sold', 'Revenue', 'Profit', 'Margin %']],
    body: top10BestSelling.map((p, idx) => [
      idx + 1,
      p.item,
      p.category,
      formatNumber(p.sold),
      formatExactCurrency(p.revenue),
      p.hasCostData ? formatExactCurrency(p.profit) : 'N/A',
      p.hasCostData ? `${p.marginPct}%` : 'N/A',
    ]),
    styles: { fontSize: 8.5, cellPadding: 5 },
    headStyles: { fillColor: [16, 185, 129], textColor: 255 },
    margin: { left: 36, right: 36 },
  });

  yPos = doc.lastAutoTable.finalY + 20;

  // Slow-Moving & Zero-Sales Products
  if (yPos > 650) {
    doc.addPage();
    yPos = 42;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('4. Slow-Moving & Zero-Sale Products', 36, yPos);

  autoTable(doc, {
    startY: yPos + 10,
    head: [['Product Name', 'Category', 'Sold', 'Remaining Stock', 'Revenue']],
    body: bottom10SlowMoving.map((p) => [
      p.item,
      p.category,
      formatNumber(p.sold),
      p.hasStock ? formatNumber(p.availableStock) : 'N/A',
      formatExactCurrency(p.revenue),
    ]),
    styles: { fontSize: 8.5, cellPadding: 5 },
    headStyles: { fillColor: [245, 158, 11], textColor: 255 },
    margin: { left: 36, right: 36 },
  });

  yPos = doc.lastAutoTable.finalY + 20;

  // Inventory & Restock Insights
  if (inventory.hasStockData && inventory.restockRecommendations.length > 0) {
    if (yPos > 650) {
      doc.addPage();
      yPos = 42;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('5. Inventory & Restocking Recommendations', 36, yPos);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Assumption: ${inventory.restockAssumptions?.formula || '14-day stock coverage target'}`,
      36,
      yPos + 14
    );

    autoTable(doc, {
      startY: yPos + 22,
      head: [['Product Name', 'Sold', 'Daily Velocity', 'Current Stock', 'Suggested Restock']],
      body: inventory.restockRecommendations.map((r) => [
        r.item,
        formatNumber(r.sold),
        `${r.dailyVelocity}/day`,
        formatNumber(r.availableStock),
        `+${formatNumber(r.suggestedRestockQty)} units`,
      ]),
      styles: { fontSize: 8.5, cellPadding: 5 },
      headStyles: { fillColor: [79, 70, 229], textColor: 255 },
      margin: { left: 36, right: 36 },
    });
    yPos = doc.lastAutoTable.finalY + 20;
  }

  // Measured Facts vs AI-Generated Recommendations
  if (yPos > 650) {
    doc.addPage();
    yPos = 42;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text('6. Measured Facts & AI Business Recommendations', 36, yPos);

  autoTable(doc, {
    startY: yPos + 10,
    head: [['Type', 'Insight', 'Details']],
    body: [
      ...insights.map((ins) => [
        ins.type === 'fact' ? 'Measured Fact' : 'AI Recommendation',
        ins.title,
        ins.description,
      ]),
      ...(aiNarrative
        ? [['AI Narrative', 'Executive Commentary', aiNarrative]]
        : []),
    ],
    styles: { fontSize: 8.5, cellPadding: 5 },
    columnStyles: { 0: { cellWidth: 95 }, 1: { cellWidth: 135 } },
    headStyles: { fillColor: [10, 25, 47], textColor: 255 },
    margin: { left: 36, right: 36 },
  });

  if (performance.bestSellingProduct) {
    doc.save(fileName);
  } else {
    doc.save(fileName);
  }
}
