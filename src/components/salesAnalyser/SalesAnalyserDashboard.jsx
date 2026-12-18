import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Boxes,
  Calendar,
  DollarSign,
  Filter,
  Layers,
  Package,
  PieChart as PieChartIcon,
  RotateCcw,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import MetricCard from '../common/MetricCard';
import {
  formatCurrency,
  formatExactCurrency,
  formatNumber,
} from '../../utils/analyticsEngine';

const PIE_COLORS = ['#2563eb', '#4f46e5', '#7c3aed', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899'];

export default function SalesAnalyserDashboard({
  analytics,
  filters,
  onFilterChange,
  onResetFilters,
  allCategories = [],
  allProducts = [],
  allStores = [],
  chartRefs,
}) {
  const [timeframe, setTimeframe] = useState('daily');
  const [productChartMode, setProductChartMode] = useState('top10');

  const {
    kpis,
    performance,
    inventory,
    top10BestSelling,
    bottom10SlowMoving,
    categories,
    dailyTrends,
    weeklyTrends,
    monthlyTrends,
  } = analytics;

  const trendData = useMemo(() => {
    if (timeframe === 'weekly') return weeklyTrends;
    if (timeframe === 'monthly') return monthlyTrends;
    return dailyTrends;
  }, [timeframe, dailyTrends, weeklyTrends, monthlyTrends]);

  const productBarData = useMemo(() => {
    return productChartMode === 'top10' ? top10BestSelling : bottom10SlowMoving;
  }, [productChartMode, top10BestSelling, bottom10SlowMoving]);

  return (
    <div className="space-y-6">
      {/* Interactive Filters Bar */}
      <div className="surface-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600">
            <Filter className="h-4 w-4 text-blue-600" />
            Interactive Sales Filters
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
              {[
                { key: 'daily', label: 'Daily' },
                { key: 'weekly', label: 'Weekly' },
                { key: 'monthly', label: 'Monthly' },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTimeframe(t.key)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    timeframe === t.key
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Filters
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Start Date
            </label>
            <div className="relative">
              <Calendar className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="date"
                value={filters.startDate}
                onChange={(e) => onFilterChange('startDate', e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-2.5 py-2 text-xs text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              End Date
            </label>
            <div className="relative">
              <Calendar className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="date"
                value={filters.endDate}
                onChange={(e) => onFilterChange('endDate', e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-2.5 py-2 text-xs text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Product Category
            </label>
            <select
              value={filters.category}
              onChange={(e) => onFilterChange('category', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
            >
              <option value="ALL">All Categories ({allCategories.length})</option>
              {allCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Individual Product
            </label>
            <select
              value={filters.product}
              onChange={(e) => onFilterChange('product', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
            >
              <option value="ALL">All Products ({allProducts.length})</option>
              {allProducts.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Retailer / Store
            </label>
            <select
              value={filters.store}
              onChange={(e) => onFilterChange('store', e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
            >
              <option value="ALL">All Stores ({allStores.length})</option>
              {allStores.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Data Accuracy Warnings */}
      {(!kpis.hasCostData || !kpis.hasStockData || !kpis.hasDateData) && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900 flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            Data Completeness Notice:
          </span>
          {!kpis.hasCostData && (
            <span>Purchase Price missing — Gross Profit &amp; Margin % withheld.</span>
          )}
          {!kpis.hasStockData && (
            <span>Remaining Stock missing — Inventory stock alerts disabled.</span>
          )}
          {!kpis.hasDateData && (
            <span>Date column missing — Time-series trend charts unavailable.</span>
          )}
        </div>
      )}

      {/* KPI Overview Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Total Revenue"
          value={formatCurrency(kpis.totalRevenue)}
          subtitle={`Avg Selling Price: ${formatExactCurrency(kpis.avgSellingPrice)}`}
          badge={
            kpis.avgOrderValue !== null
              ? `AOV ${formatExactCurrency(kpis.avgOrderValue)}`
              : `${kpis.storeCount} store(s)`
          }
          icon={DollarSign}
          accent="blue"
        />
        <MetricCard
          title="Total Units Sold"
          value={formatNumber(kpis.totalUnitsSold)}
          subtitle={`${formatNumber(kpis.uniqueProducts)} unique SKUs · ${formatNumber(
            kpis.totalProducts
          )} rows`}
          badge={performance.mostPopularCategory?.category || 'Active'}
          icon={ShoppingBag}
          accent="emerald"
        />
        <MetricCard
          title="Gross Profit"
          value={kpis.hasCostData ? formatCurrency(kpis.grossProfit) : 'N/A'}
          subtitle={
            kpis.hasCostData
              ? `Purchase Cost: ${formatCurrency(kpis.totalPurchaseCost)}`
              : 'Purchase Price column missing'
          }
          badge={
            kpis.hasCostData
              ? performance.lossGeneratingProducts.length > 0
                ? `${performance.lossGeneratingProducts.length} loss SKU(s)`
                : 'Cost Verified'
              : 'Withheld'
          }
          icon={TrendingUp}
          accent={kpis.hasCostData ? 'purple' : 'amber'}
        />
        <MetricCard
          title="Profit Margin"
          value={kpis.hasCostData && kpis.profitMarginPct !== null ? `${kpis.profitMarginPct}%` : 'N/A'}
          subtitle={
            kpis.hasStockData
              ? `${formatNumber(kpis.availableStock)} units in stock (${formatNumber(
                  kpis.unsoldProducts
                )} unsold)`
              : 'Stock column not supplied'
          }
          badge={
            kpis.hasStockData
              ? `${inventory.lowStockProducts.length} low stock`
              : 'Margin Check'
          }
          icon={Boxes}
          accent="navy"
        />
      </div>

      {/* Product Performance Snapshot Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="surface-card rounded-2xl p-4 text-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Best-Selling Product
          </p>
          <p className="mt-1.5 font-display text-sm font-bold text-slate-900 truncate">
            {performance.bestSellingProduct?.item || '—'}
          </p>
          <p className="mt-0.5 text-emerald-700 font-semibold tabular-nums">
            {performance.bestSellingProduct
              ? `${formatNumber(performance.bestSellingProduct.sold)} units sold`
              : 'No data'}
          </p>
        </div>

        <div className="surface-card rounded-2xl p-4 text-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Highest Revenue Product
          </p>
          <p className="mt-1.5 font-display text-sm font-bold text-slate-900 truncate">
            {performance.highestRevenueProduct?.item || '—'}
          </p>
          <p className="mt-0.5 text-blue-700 font-semibold tabular-nums">
            {performance.highestRevenueProduct
              ? formatExactCurrency(performance.highestRevenueProduct.revenue)
              : 'No data'}
          </p>
        </div>

        <div className="surface-card rounded-2xl p-4 text-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Highest Profit Product
          </p>
          <p className="mt-1.5 font-display text-sm font-bold text-slate-900 truncate">
            {kpis.hasCostData ? performance.highestProfitProduct?.item || '—' : 'Cost Missing'}
          </p>
          <p className="mt-0.5 text-violet-700 font-semibold tabular-nums">
            {kpis.hasCostData && performance.highestProfitProduct
              ? `${formatExactCurrency(performance.highestProfitProduct.profit)} (${
                  performance.highestProfitProduct.marginPct
                }%)`
              : 'N/A without Purchase Price'}
          </p>
        </div>

        <div className="surface-card rounded-2xl p-4 text-xs">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Worst-Selling / Zero Sales
          </p>
          <p className="mt-1.5 font-display text-sm font-bold text-slate-900 truncate">
            {performance.worstSellingProduct?.item || '—'}
          </p>
          <p className="mt-0.5 text-amber-700 font-semibold tabular-nums">
            {performance.worstSellingProduct
              ? `${formatNumber(performance.worstSellingProduct.sold)} sold · ${
                  performance.zeroSalesProducts.length
                } zero-sale SKU(s)`
              : 'No data'}
          </p>
        </div>
      </div>

      {/* Row 1 Charts: Sales Trend Line Chart + Category Revenue Pie Chart */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div
          ref={chartRefs?.salesTrendRef}
          className="surface-card rounded-3xl p-5 sm:p-6 lg:col-span-8"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-blue-600" />
                Sales Trend Line Chart ({timeframe})
              </h2>
              <p className="text-xs text-slate-500">
                Revenue{kpis.hasCostData ? ', Gross Profit' : ''} and sales progression over time
              </p>
            </div>
          </div>

          {trendData.length === 0 ? (
            <div className="flex h-72 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-500">
              No dated rows available for the selected filters.
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                    formatter={(v, name) => [formatExactCurrency(v), name]}
                  />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="revenue"
                    name="Total Revenue"
                    stroke="#2563eb"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                  {kpis.hasCostData && (
                    <Line
                      type="monotone"
                      dataKey="profit"
                      name="Gross Profit"
                      stroke="#10b981"
                      strokeWidth={2.2}
                      dot={{ r: 3 }}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div
          ref={chartRefs?.categoryPieRef}
          className="surface-card rounded-3xl p-5 sm:p-6 lg:col-span-4"
        >
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
                <PieChartIcon className="h-5 w-5 text-violet-600" />
                Category Revenue Share
              </h2>
              <p className="text-xs text-slate-500">Revenue contribution by category</p>
            </div>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categories}
                  dataKey="revenue"
                  nameKey="category"
                  cx="50%"
                  cy="45%"
                  innerRadius={48}
                  outerRadius={82}
                  paddingAngle={3}
                >
                  {categories.map((entry, idx) => (
                    <Cell
                      key={entry.category}
                      fill={PIE_COLORS[idx % PIE_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                  formatter={(v) => [formatExactCurrency(v), 'Revenue']}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 2 Charts: Product-wise Sales Bar Chart (Top 10 / Bottom 10) + Profit Comparison Chart */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div
          ref={chartRefs?.productSalesRef}
          className="surface-card rounded-3xl p-5 sm:p-6 lg:col-span-6"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-blue-600" />
                Product-Wise Sales Bar Chart
              </h2>
              <p className="text-xs text-slate-500">
                Toggle between Top 10 Best-Selling and Bottom 10 Slow-Moving products
              </p>
            </div>
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => setProductChartMode('top10')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  productChartMode === 'top10'
                    ? 'bg-white text-emerald-700 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Top 10 Best
              </button>
              <button
                type="button"
                onClick={() => setProductChartMode('bottom10')}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  productChartMode === 'bottom10'
                    ? 'bg-white text-amber-700 shadow-xs'
                    : 'text-slate-600'
                }`}
              >
                Bottom 10 Slow
              </button>
            </div>
          </div>

          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={productBarData}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis
                  type="category"
                  dataKey="item"
                  width={130}
                  tick={{ fontSize: 11, fill: '#334155' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                  formatter={(v) => [formatNumber(v), 'Units Sold']}
                />
                <Bar
                  dataKey="sold"
                  name="Units Sold"
                  fill={productChartMode === 'top10' ? '#2563eb' : '#f59e0b'}
                  radius={[0, 6, 6, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div
          ref={chartRefs?.profitComparisonRef}
          className="surface-card rounded-3xl p-5 sm:p-6 lg:col-span-6"
        >
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
                <Layers className="h-5 w-5 text-violet-600" />
                Profit Comparison Chart
              </h2>
              <p className="text-xs text-slate-500">
                {kpis.hasCostData
                  ? 'Category Revenue vs. Purchase Cost vs. Gross Profit'
                  : 'Category Revenue (Purchase Cost unavailable in dataset)'}
              </p>
            </div>
          </div>

          <div className="h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categories} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="category"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                  formatter={(v, name) => [formatExactCurrency(v), name]}
                />
                <Legend />
                <Bar dataKey="revenue" name="Revenue" fill="#2563eb" radius={[6, 6, 0, 0]} />
                {kpis.hasCostData && (
                  <Bar dataKey="purchaseCost" name="Purchase Cost" fill="#94a3b8" radius={[6, 6, 0, 0]} />
                )}
                {kpis.hasCostData && (
                  <Bar dataKey="profit" name="Gross Profit" fill="#10b981" radius={[6, 6, 0, 0]} />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 3: Inventory Status Visualization + Top 10 / Bottom 10 Leaderboards */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div
          ref={chartRefs?.inventoryRef}
          className="surface-card rounded-3xl p-5 sm:p-6 lg:col-span-5 space-y-4"
        >
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
              <Package className="h-5 w-5 text-indigo-600" />
              Inventory Status Visualization
            </h2>
            <p className="text-xs text-slate-500">
              SKU counts and stock units across inventory health tiers
            </p>
          </div>

          {!inventory.hasStockData ? (
            <div className="flex h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
              <Boxes className="h-8 w-8 text-slate-400 mb-2" />
              Remaining Stock / Unsold columns were not supplied in this spreadsheet. Map a stock
              column to unlock inventory health tracking and restock quantities.
            </div>
          ) : (
            <>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={inventory.statusBreakdown}
                    margin={{ top: 8, right: 10, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis
                      dataKey="status"
                      tick={{ fontSize: 10, fill: '#475569' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                    <Legend />
                    <Bar dataKey="count" name="SKUs" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="units" name="Stock Units" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              {inventory.restockAssumptions && (
                <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3 text-[11px] text-blue-900">
                  <strong>Restock Assumption:</strong> {inventory.restockAssumptions.formula} (
                  {inventory.restockAssumptions.observedDaysSpan}-day window).
                </div>
              )}
            </>
          )}
        </div>

        {/* Top 10 Best-Selling & Bottom 10 Slow-Moving Lists */}
        <div className="grid gap-6 sm:grid-cols-2 lg:col-span-7">
          <div className="surface-card rounded-3xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-emerald-600" />
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Top 10 Best-Selling Products
                </h3>
              </div>
              <TrendingUp className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {top10BestSelling.map((p, idx) => (
                <div
                  key={p.item}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">
                      <span className="text-slate-400 mr-1">#{idx + 1}</span>
                      {p.item}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {p.category}
                      {p.hasCostData ? ` · ${p.marginPct}% margin` : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <p className="font-bold text-emerald-700">{formatNumber(p.sold)} sold</p>
                    <p className="text-[11px] text-slate-500">{formatCurrency(p.revenue)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="surface-card rounded-3xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Bottom 10 Slow-Moving Products
                </h3>
              </div>
              <TrendingDown className="h-4 w-4 text-amber-600" />
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {bottom10SlowMoving.map((p, idx) => (
                <div
                  key={p.item}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">
                      <span className="text-slate-400 mr-1">#{idx + 1}</span>
                      {p.item}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {p.category} · {formatExactCurrency(p.avgSellingPrice)}
                    </p>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        p.sold === 0 ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {formatNumber(p.sold)} sold
                    </span>
                    {p.hasStock && (
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {formatNumber(p.availableStock)} in stock
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Restocking Quantities & Loss-Making Products Tables */}
      {inventory.hasStockData && inventory.restockRecommendations.length > 0 && (
        <div className="surface-card rounded-3xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-6 py-4">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                Suggested Restocking Quantities
              </h3>
              <p className="text-xs text-slate-500">
                {inventory.restockAssumptions?.formula}
              </p>
            </div>
            <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
              {inventory.restockRecommendations.length} product(s) flagged
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3">Product</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">Units Sold</th>
                  <th className="px-4 py-3 text-right">Daily Velocity</th>
                  <th className="px-4 py-3 text-right">Remaining Stock</th>
                  <th className="px-6 py-3 text-right">Suggested Restock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {inventory.restockRecommendations.map((r) => (
                  <tr key={r.item} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3 font-semibold text-slate-900">{r.item}</td>
                    <td className="px-4 py-3 text-slate-600">{r.category}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatNumber(r.sold)}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-600">
                      {r.dailyVelocity}/day
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-rose-700 font-semibold">
                      {formatNumber(r.availableStock)}
                    </td>
                    <td className="px-6 py-3 text-right tabular-nums">
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-bold text-blue-700">
                        +{formatNumber(r.suggestedRestockQty)} units
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
