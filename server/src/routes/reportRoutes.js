import { Router } from 'express';
import * as XLSX from 'xlsx';
import { analyzeSalesRecords } from '../services/salesAnalysisService.js';

const router = Router();

router.post('/excel', (req, res) => {
  try {
    const { records = [], filters = {}, retailerName = 'RetailMind Retailer' } = req.body || {};
    const analysis = analyzeSalesRecords(records, filters);

    const wb = XLSX.utils.book_new();
    const summarySheet = XLSX.utils.json_to_sheet([
      {
        Retailer: retailerName,
        'Date Range': analysis.kpis.dateRange?.min
          ? `${analysis.kpis.dateRange.min} to ${analysis.kpis.dateRange.max}`
          : 'All Dates',
        'Total Units Sold': analysis.kpis.totalUnitsSold,
        'Total Revenue': analysis.kpis.totalRevenue,
        'Total Purchase Cost': analysis.kpis.hasCostData ? analysis.kpis.totalPurchaseCost : 'N/A (Cost Missing)',
        'Gross Profit': analysis.kpis.hasCostData ? analysis.kpis.grossProfit : 'N/A (Cost Missing)',
        'Profit Margin %': analysis.kpis.hasCostData ? analysis.kpis.profitMarginPct : 'N/A',
        'Avg Selling Price': analysis.kpis.avgSellingPrice,
        'Avg Order Value': analysis.kpis.avgOrderValue ?? 'N/A',
        'Unique Products': analysis.kpis.uniqueProducts,
        'Available Stock': analysis.kpis.hasStockData ? analysis.kpis.availableStock : 'N/A (Stock Missing)',
      },
    ]);
    XLSX.utils.book_append_sheet(wb, summarySheet, 'Executive_Summary');

    const productSheet = XLSX.utils.json_to_sheet(
      analysis.products.map((p) => ({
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
      }))
    );
    XLSX.utils.book_append_sheet(wb, productSheet, 'Product_Performance');

    const categorySheet = XLSX.utils.json_to_sheet(
      analysis.categories.map((c) => ({
        Category: c.category,
        'Unique Products': c.productCount,
        'Units Sold': c.sold,
        Revenue: c.revenue,
        'Purchase Cost': c.purchaseCost ?? 'N/A',
        'Gross Profit': c.profit ?? 'N/A',
        'Margin %': c.marginPct ?? 'N/A',
      }))
    );
    XLSX.utils.book_append_sheet(wb, categorySheet, 'Category_Breakdown');

    const insightsSheet = XLSX.utils.json_to_sheet(
      analysis.insights.map((ins) => ({
        Classification: ins.type === 'fact' ? 'Measured Fact' : 'AI Recommendation',
        Severity: ins.severity,
        Title: ins.title,
        Details: ins.description,
        Metric: ins.metricBadge,
      }))
    );
    XLSX.utils.book_append_sheet(wb, insightsSheet, 'Insights_Recommendations');

    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', 'attachment; filename="RetailMind_Sales_Report.xlsx"');
    return res.send(buffer);
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Excel export failed.' });
  }
});

export default router;
