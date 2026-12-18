import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import * as XLSX from 'xlsx';
import {
  AlertTriangle,
  BarChart3,
  Boxes,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  GitCompare,
  Layers,
  PackageCheck,
  Store,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useRetailData } from '../context/RetailDataContext';
import {
  exportAnalyticsCsv,
  formatCurrency,
  formatExactCurrency,
  formatNumber,
} from '../utils/analyticsEngine';

function exportExecutiveWorkbook(analytics) {
  const wb = XLSX.utils.book_new();

  const kpiSheet = XLSX.utils.json_to_sheet([
    {
      'Total Revenue': analytics.kpis.totalRevenue,
      'Total Profit': analytics.kpis.totalProfit,
      'Avg Margin %': analytics.kpis.avgMarginPct,
      'Total Units Sold': analytics.kpis.totalSold,
      'Total Products': analytics.kpis.totalProducts,
      'Unsold Products': analytics.kpis.unsoldProducts,
      'Available Stock': analytics.kpis.availableStock,
      'Active Stores': analytics.kpis.storeCount,
    },
  ]);
  XLSX.utils.book_append_sheet(wb, kpiSheet, 'Executive_Summary');

  const productSheet = XLSX.utils.json_to_sheet(
    analytics.products.map((p) => ({
      SKU: p.sku,
      'Product Name': p.item,
      Category: p.category,
      'Avg Selling Price': p.avgSellingPrice,
      'Avg Purchase Price': p.avgPurchasePrice,
      'Units Sold': p.sold,
      'Unsold Units': p.unsold,
      'Available Stock': p.availableStock,
      Revenue: p.revenue,
      Profit: p.profit,
      'Margin %': p.marginPct,
      'Lowest Price Store': p.lowestPriceStore?.store || '',
      'Lowest Price': p.lowestPriceStore?.sellingPrice ?? '',
    }))
  );
  XLSX.utils.book_append_sheet(wb, productSheet, 'Product_Performance');

  const storeSheet = XLSX.utils.json_to_sheet(
    analytics.stores.map((s) => ({
      Store: s.store,
      Revenue: s.revenue,
      Profit: s.profit,
      'Margin %': s.marginPct,
      'Units Sold': s.sold,
      'Products Tracked': s.productCount,
      'Available Stock': s.availableStock,
      'Unsold Products': s.unsoldProducts,
    }))
  );
  XLSX.utils.book_append_sheet(wb, storeSheet, 'Store_Comparison');

  XLSX.writeFile(wb, 'RetailMind_Executive_Report.xlsx');
}

export default function AnalyticsPage() {
  const { analytics, globalAnalytics, selectedStore, isDemoMode } = useRetailData();
  const [timeframe, setTimeframe] = useState('daily');
  const [metricView, setMetricView] = useState('financials');

  const trendData = useMemo(() => {
    if (timeframe === 'weekly') return analytics.weeklyTrends;
    if (timeframe === 'monthly') return analytics.monthlyTrends;
    return analytics.dailyTrends;
  }, [timeframe, analytics]);

  // Always show multi-store comparison from globalAnalytics so user sees full shop benchmarks
  const multiStoreList = globalAnalytics.stores;
  const priceComparisonRows = globalAnalytics.priceComparison;

  if (analytics.kpis.totalProducts === 0) {
    return (
      <div className="surface-card rounded-3xl p-12 text-center">
        <BarChart3 className="mx-auto h-10 w-10 text-blue-600" />
        <h2 className="font-display mt-4 text-xl font-bold text-slate-900">
          No Analytics Available
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          Upload an Excel or CSV spreadsheet to generate daily, weekly, and monthly sales, profit,
          inventory, and multi-store price reports.
        </p>
        <Link
          to="/upload"
          className="accent-gradient mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
        >
          <FileSpreadsheet className="h-4 w-4" />
          Upload Retail Data
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Downloadable Reports */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
              Visual Analytics &amp; Reports
            </h1>
            {isDemoMode && (
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                Sample Demo Data
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Granular sales velocity, profit margins, inventory health, and cross-store price
            comparisons for{' '}
            <span className="font-semibold text-slate-700">
              {selectedStore === 'ALL' ? 'All Active Stores' : selectedStore}
            </span>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => exportAnalyticsCsv(analytics.products)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
          >
            <Download className="h-4 w-4 text-blue-600" />
            Download CSV
          </button>
          <button
            type="button"
            onClick={() => exportExecutiveWorkbook(analytics)}
            className="accent-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export Excel Report (.xlsx)
          </button>
        </div>
      </div>

      {/* Daily / Weekly / Monthly Sales & Revenue Trends */}
      <div className="surface-card rounded-3xl p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-blue-600" />
              Daily, Weekly &amp; Monthly Sales Trends
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Switch granularity and toggle between Revenue/Profit and Units Sold
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
              {[
                { key: 'daily', label: 'Daily' },
                { key: 'weekly', label: 'Weekly' },
                { key: 'monthly', label: 'Monthly' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setTimeframe(tab.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    timeframe === tab.key
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => setMetricView('financials')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  metricView === 'financials'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Revenue &amp; Profit
              </button>
              <button
                type="button"
                onClick={() => setMetricView('units')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  metricView === 'units'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Units Sold
              </button>
            </div>
          </div>
        </div>

        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            {metricView === 'financials' ? (
              <AreaChart data={trendData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="anaRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="anaProf" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`}
                />
                <Tooltip
                  contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                  formatter={(v, name) => [
                    formatExactCurrency(v),
                    name === 'revenue' ? 'Revenue' : 'Net Profit',
                  ]}
                />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue"
                  stroke="#2563eb"
                  strokeWidth={2.5}
                  fill="url(#anaRev)"
                />
                <Area
                  type="monotone"
                  dataKey="profit"
                  name="Net Profit"
                  stroke="#10b981"
                  strokeWidth={2.2}
                  fill="url(#anaProf)"
                />
              </AreaChart>
            ) : (
              <BarChart data={trendData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                  formatter={(v) => [formatNumber(v), 'Units Sold']}
                />
                <Bar dataKey="sold" name="Units Sold" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>

      {/* Profit Analysis + Product Performance */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Profit Analysis by Category */}
        <div className="surface-card rounded-3xl p-6 lg:col-span-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
                <Layers className="h-5 w-5 text-violet-600" />
                Profit &amp; Margin Analysis
              </h2>
              <p className="text-xs text-slate-500">
                Revenue vs. Net Profit across product categories
              </p>
            </div>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              {analytics.kpis.hasCostData && analytics.kpis.avgMarginPct !== null
                ? `${analytics.kpis.avgMarginPct}% Avg Margin`
                : 'Cost Missing'}
            </span>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.categories} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                />
                <Tooltip
                  contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                  formatter={(v, name) => [formatExactCurrency(v), name]}
                />
                <Legend />
                <Bar dataKey="revenue" name="Revenue" fill="#2563eb" radius={[6, 6, 0, 0]} />
                <Bar dataKey="profit" name="Net Profit" fill="#7c3aed" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Product Performance Ranking */}
        <div className="surface-card rounded-3xl p-6 lg:col-span-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
                <PackageCheck className="h-5 w-5 text-blue-600" />
                Top Product Performance
              </h2>
              <p className="text-xs text-slate-500">
                Top 7 SKUs by revenue with profit &amp; margin share
              </p>
            </div>
            <Link to="/products" className="text-xs font-semibold text-blue-600 hover:text-blue-700">
              All SKUs →
            </Link>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics.products.slice(0, 7)}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                />
                <YAxis
                  type="category"
                  dataKey="item"
                  width={135}
                  tick={{ fontSize: 11, fill: '#334155' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                  formatter={(v, name) => [formatExactCurrency(v), name]}
                />
                <Legend />
                <Bar dataKey="revenue" name="Revenue" fill="#0ea5e9" radius={[0, 6, 6, 0]} />
                <Bar dataKey="profit" name="Profit" fill="#10b981" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Inventory Analysis: Restock Priorities & Unsold Stock */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="surface-card rounded-3xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-100">
                <Boxes className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Inventory Restock Recommendations
                </h2>
                <p className="text-xs text-slate-500">
                  High-velocity items running low on available stock
                </p>
              </div>
            </div>
            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
              {analytics.restockRecommendations.length} flagged
            </span>
          </div>

          {analytics.restockRecommendations.length === 0 ? (
            <div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-5 text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              All fast-moving SKUs currently have sufficient stock coverage.
            </div>
          ) : (
            <div className="space-y-2.5">
              {analytics.restockRecommendations.map((item) => (
                <div
                  key={item.item}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/80 px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{item.item}</p>
                    <p className="text-[11px] text-slate-500">
                      {item.category} · {formatNumber(item.sold)} sold ({formatCurrency(item.revenue)})
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="rounded-full bg-rose-50 px-2.5 py-0.5 font-semibold text-rose-700 tabular-nums">
                      {formatNumber(item.availableStock)} left
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="surface-card rounded-3xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 border border-rose-100">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Unsold &amp; Slow-Moving Inventory
                </h2>
                <p className="text-xs text-slate-500">
                  Items with zero sales or unsold stock exceeding 1.5x units sold
                </p>
              </div>
            </div>
            <span className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700">
              {analytics.unsoldItems.length} SKUs
            </span>
          </div>

          {analytics.unsoldItems.length === 0 ? (
            <div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-5 text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              No slow-moving or dead-stock risks detected in this selection.
            </div>
          ) : (
            <div className="space-y-2.5">
              {analytics.unsoldItems.map((item) => (
                <div
                  key={item.item}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/80 px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{item.item}</p>
                    <p className="text-[11px] text-slate-500">
                      Price: {formatExactCurrency(item.avgSellingPrice)} · {item.category}
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="font-semibold text-rose-700">
                      {formatNumber(item.unsold)} unsold
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {formatNumber(item.sold)} sold
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Store Comparison Chart & Multi-Store Price Comparison Table */}
      <div className="surface-card rounded-3xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
              <Store className="h-5 w-5 text-blue-600" />
              Participating Store Performance Comparison
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Side-by-side revenue, profit, units sold, and stock across all uploaded shops
            </p>
          </div>
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            {multiStoreList.length} Store{multiStoreList.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="h-72 lg:col-span-7">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={multiStoreList} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="store" tick={{ fontSize: 11, fill: '#334155' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                />
                <Tooltip
                  contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                  formatter={(v, name) => [formatExactCurrency(v), name]}
                />
                <Legend />
                <Bar dataKey="revenue" name="Revenue" fill="#2563eb" radius={[6, 6, 0, 0]} />
                <Bar dataKey="profit" name="Net Profit" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-3 lg:col-span-5">
            {multiStoreList.map((st, idx) => (
              <div
                key={st.store}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-bold text-slate-900">
                    #{idx + 1} {st.store}
                  </span>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">
                    {st.hasCostData && st.marginPct !== null ? `${st.marginPct}% margin` : 'Cost N/A'}
                  </span>
                </div>
                <div className="mt-2.5 grid grid-cols-3 gap-2 tabular-nums">
                  <div>
                    <p className="text-[11px] text-slate-400">Revenue</p>
                    <p className="font-bold text-slate-900">{formatCurrency(st.revenue)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400">Profit</p>
                    <p className="font-bold text-emerald-600">{formatCurrency(st.profit)}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-400">Sold / Stock</p>
                    <p className="font-bold text-slate-800">
                      {formatNumber(st.sold)} / {formatNumber(st.availableStock)}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Multi-Store Product Price Comparison Matrix */}
      <div className="surface-card rounded-3xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <GitCompare className="h-5 w-5 text-violet-600" />
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Multi-Store Product Price Comparison
              </h2>
              <p className="text-xs text-slate-500">
                Identify which participating shop offers the lowest and highest selling price per SKU
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3.5">Product</th>
                <th className="px-4 py-3.5">Category</th>
                <th className="px-4 py-3.5">Lowest Price Shop</th>
                <th className="px-4 py-3.5 text-right">Lowest Price</th>
                <th className="px-4 py-3.5">Highest Price Shop</th>
                <th className="px-4 py-3.5 text-right">Highest Price</th>
                <th className="px-6 py-3.5 text-right">Price Spread</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {priceComparisonRows.map((row) => (
                <tr key={row.item} className="hover:bg-slate-50/70">
                  <td className="px-6 py-3.5">
                    <p className="font-semibold text-slate-900">{row.item}</p>
                    <p className="font-mono text-[11px] text-slate-400">{row.sku}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                      {row.category}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                      {row.lowestStore}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right font-bold text-emerald-700 tabular-nums">
                    {formatExactCurrency(row.lowestPrice)}
                  </td>
                  <td className="px-4 py-3.5 text-slate-700 font-medium">{row.highestStore}</td>
                  <td className="px-4 py-3.5 text-right font-semibold text-slate-800 tabular-nums">
                    {formatExactCurrency(row.highestPrice)}
                  </td>
                  <td className="px-6 py-3.5 text-right tabular-nums">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        row.spread > 0
                          ? 'bg-violet-50 text-violet-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {formatExactCurrency(row.spread)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
