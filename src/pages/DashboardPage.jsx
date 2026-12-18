import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  Bot,
  Boxes,
  DollarSign,
  FileSpreadsheet,
  Package,
  PackageX,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Store,
  TrendingDown,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import MetricCard from '../components/common/MetricCard';
import { useRetailData } from '../context/RetailDataContext';
import {
  formatCurrency,
  formatExactCurrency,
  formatNumber,
} from '../utils/analyticsEngine';

const CATEGORY_COLORS = ['#2563eb', '#4f46e5', '#7c3aed', '#0ea5e9', '#10b981', '#f59e0b'];

function EmptyWorkspaceState({ onLoadDemo }) {
  return (
    <div className="surface-card rounded-3xl p-10 text-center sm:p-14">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 border border-blue-100">
        <FileSpreadsheet className="h-7 w-7" />
      </div>
      <h2 className="font-display mt-5 text-2xl font-bold text-slate-900">
        No Active Retailer Dataset Loaded
      </h2>
      <p className="mx-auto mt-2.5 max-w-lg text-sm leading-relaxed text-slate-600">
        Upload an Excel (<code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">.xlsx</code>,{' '}
        <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">.xls</code>) or CSV spreadsheet
        from one or more shops to compute real revenue, profit, stock, and price insights—or load the
        4-store demo dataset to explore.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/upload"
          className="accent-gradient inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-sm"
        >
          <FileSpreadsheet className="h-4 w-4" />
          Upload Excel / CSV
        </Link>
        <button
          type="button"
          onClick={onLoadDemo}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RotateCcw className="h-4 w-4" />
          Load 4-Store Demo Data
        </button>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const {
    analytics,
    stores,
    selectedStore,
    isDemoMode,
    loadDemoDataset,
    user,
  } = useRetailData();

  const {
    kpis,
    bestSellingProducts,
    lowPerformingProducts,
    categories,
    dailyTrends,
    recentTransactions,
  } = analytics;

  if (kpis.totalProducts === 0) {
    return <EmptyWorkspaceState onLoadDemo={loadDemoDataset} />;
  }

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
              Retailer Dashboard
            </h1>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                isDemoMode
                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-700'
              }`}
            >
              {isDemoMode ? 'Sample Demo Data' : 'Uploaded Store Data'}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Showing live metrics for{' '}
            <span className="font-semibold text-slate-700">
              {selectedStore === 'ALL' ? `All ${stores.length} Active Stores` : selectedStore}
            </span>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/sales-analyser"
            className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-700 shadow-xs transition hover:bg-blue-100"
          >
            <Sparkles className="h-4 w-4 text-blue-600" />
            Sales Analyser
          </Link>
          <Link
            to="/upload"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-4 w-4 text-blue-600" />
            Upload Excel
          </Link>
          <Link
            to="/assistant"
            className="accent-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-blue-600/20 transition hover:opacity-95"
          >
            <Bot className="h-4 w-4" />
            Ask AI Assistant
          </Link>
        </div>
      </div>

      {/* Primary KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Total Revenue"
          value={formatCurrency(kpis.totalRevenue)}
          subtitle={
            kpis.hasCostData
              ? `Net profit: ${formatCurrency(kpis.totalProfit)}`
              : 'Purchase cost not supplied'
          }
          badge={kpis.hasCostData ? `${kpis.avgMarginPct}% margin` : 'Cost Missing'}
          icon={DollarSign}
          accent="blue"
        />
        <MetricCard
          title="Total Sales"
          value={formatNumber(kpis.totalSold)}
          subtitle={`Units sold across ${kpis.storeCount} shop${kpis.storeCount === 1 ? '' : 's'}`}
          badge="Active Velocity"
          icon={ShoppingBag}
          accent="emerald"
        />
        <MetricCard
          title="Total Products"
          value={formatNumber(kpis.uniqueProducts ?? kpis.totalProducts)}
          subtitle={
            kpis.hasStockData
              ? `${formatNumber(kpis.availableStock)} units currently in stock`
              : 'Stock column not supplied'
          }
          badge={`${categories.length} categories`}
          icon={Package}
          accent="purple"
        />
        <MetricCard
          title="Unsold Products"
          value={kpis.hasStockData ? formatNumber(kpis.unsoldProducts) : 'N/A'}
          subtitle={
            kpis.hasStockData
              ? 'Closing unsold units across active SKUs'
              : 'No remaining stock column'
          }
          badge={
            !kpis.hasStockData
              ? 'No Stock Data'
              : kpis.unsoldProducts > 0
              ? 'Monitor Stock'
              : 'Healthy'
          }
          icon={PackageX}
          accent="amber"
        />
      </div>

      {/* Sales Trend + Retailer Profile */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Sales Trend Chart */}
        <div className="surface-card rounded-2xl p-5 sm:p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Revenue &amp; Profit Sales Trend
              </h2>
              <p className="text-xs text-slate-500">
                Daily performance aggregated directly from active store sheets
              </p>
            </div>
            <Link
              to="/analytics"
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              Daily / Weekly / Monthly
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailyTrends} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="dashRevGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="dashProfGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#7c3aed" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => (String(v).length >= 10 ? String(v).slice(5) : v)}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.1)',
                    fontSize: '12px',
                  }}
                  formatter={(value, name) => [
                    formatExactCurrency(value),
                    name === 'revenue' ? 'Revenue' : 'Profit',
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#2563eb"
                  strokeWidth={2.5}
                  fill="url(#dashRevGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="profit"
                  stroke="#7c3aed"
                  strokeWidth={2}
                  fill="url(#dashProfGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Retailer Profile & Quick AI Summary Card */}
        <div className="space-y-6 lg:col-span-4">
          <div className="surface-card rounded-2xl p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="accent-gradient flex h-12 w-12 items-center justify-center rounded-2xl text-white font-display font-bold text-lg shadow-sm">
                  {user.name?.charAt(0)?.toUpperCase() || 'R'}
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    {user.name}
                  </h2>
                  <p className="text-xs text-slate-500">{user.role || 'Retail Operator'}</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700">
                <UserCheck className="h-3 w-3" />
                Verified
              </span>
            </div>

            <div className="mt-5 space-y-2.5 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Organization</span>
                <span className="font-semibold text-slate-800">{user.storeName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Account Email</span>
                <span className="font-medium text-slate-700 truncate max-w-[175px]">
                  {user.email}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Workspace Plan</span>
                <span className="font-semibold text-violet-700">
                  {user.plan || 'Pro Analytics'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Active Stores</span>
                <span className="font-semibold text-slate-800">{stores.length}</span>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2">
              <Link
                to="/settings"
                className="flex-1 rounded-xl border border-slate-200 bg-white py-2 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Edit Profile
              </Link>
              <Link
                to="/products"
                className="flex-1 rounded-xl border border-blue-200 bg-blue-50 py-2 text-center text-xs font-semibold text-blue-700 hover:bg-blue-100"
              >
                Browse SKUs
              </Link>
            </div>
          </div>

          {/* Navy AI Quick Prompt Box */}
          <div className="navy-gradient rounded-2xl p-5 text-white shadow-lg">
            <div className="flex items-center gap-2 text-xs font-semibold text-blue-300">
              <Sparkles className="h-4 w-4" />
              AI Portfolio Snapshot
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-200">
              {bestSellingProducts[0] ? (
                <>
                  Top mover is{' '}
                  <strong className="text-white">{bestSellingProducts[0].item}</strong> with{' '}
                  <strong className="text-white">
                    {formatNumber(bestSellingProducts[0].sold)}
                  </strong>{' '}
                  units sold ({formatCurrency(bestSellingProducts[0].revenue)}).
                </>
              ) : (
                'Upload sales data to unlock instant AI SKU insights.'
              )}
            </p>
            <Link
              to="/assistant"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20 transition"
            >
              <Bot className="h-3.5 w-3.5 text-blue-300" />
              Open AI Chat
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Category Chart + Best-Selling & Low-Performing Products */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Product Category Chart */}
        <div className="surface-card rounded-2xl p-5 sm:p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Revenue by Category
              </h2>
              <p className="text-xs text-slate-500">
                Category contribution across active stores
              </p>
            </div>
            <Boxes className="h-5 w-5 text-blue-600" />
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categories}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                />
                <YAxis
                  type="category"
                  dataKey="category"
                  width={105}
                  tick={{ fontSize: 11, fill: '#334155', fontWeight: 500 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                  formatter={(v) => [formatExactCurrency(v), 'Revenue']}
                />
                <Bar dataKey="revenue" radius={[0, 8, 8, 0]} barSize={20}>
                  {categories.map((entry, idx) => (
                    <Cell
                      key={entry.category}
                      fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Best-Selling & Low-Performing Products */}
        <div className="grid gap-6 sm:grid-cols-2 lg:col-span-7">
          {/* Best-Selling */}
          <div className="surface-card rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                  <Award className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Best-Selling Products
                  </h2>
                  <p className="text-[11px] text-slate-500">Ranked by units sold</p>
                </div>
              </div>
              <TrendingUp className="h-4 w-4 text-emerald-600" />
            </div>

            <div className="space-y-3">
              {bestSellingProducts.slice(0, 5).map((prod, idx) => (
                <div
                  key={prod.item}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900">
                      <span className="mr-1.5 text-slate-400">#{idx + 1}</span>
                      {prod.item}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {prod.category} · {prod.marginPct}% margin
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-bold text-emerald-700 tabular-nums">
                      {formatNumber(prod.sold)} sold
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      {formatCurrency(prod.revenue)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Low-Performing */}
          <div className="surface-card rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                  <AlertTriangle className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Low-Performing Products
                  </h2>
                  <p className="text-[11px] text-slate-500">Slow velocity or unsold stock</p>
                </div>
              </div>
              <TrendingDown className="h-4 w-4 text-amber-600" />
            </div>

            <div className="space-y-3">
              {lowPerformingProducts.slice(0, 5).map((prod) => (
                <div
                  key={prod.item}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900">
                      {prod.item}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {prod.category} · {formatExactCurrency(prod.avgSellingPrice)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                        prod.sold === 0
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {formatNumber(prod.sold)} sold
                    </span>
                    <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                      {formatNumber(prod.unsold)} unsold
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Transactions Table */}
      <div className="surface-card rounded-2xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Recent Store Transactions
            </h2>
            <p className="text-xs text-slate-500">
              Latest sales &amp; inventory snapshots extracted from uploaded spreadsheets
            </p>
          </div>
          <Link
            to="/products"
            className="text-xs font-semibold text-blue-600 hover:text-blue-700"
          >
            View full catalog →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Date</th>
                <th className="px-4 py-3">Store</th>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Price</th>
                <th className="px-4 py-3 text-right">Sold</th>
                <th className="px-4 py-3 text-right">Stock</th>
                <th className="px-4 py-3 text-right">Revenue</th>
                <th className="px-5 py-3 text-right">Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentTransactions.map((tx) => (
                <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="whitespace-nowrap px-5 py-3 font-mono text-[11px] text-slate-500">
                    {tx.date}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-700">
                    <span className="inline-flex items-center gap-1.5">
                      <Store className="h-3.5 w-3.5 text-blue-500" />
                      {tx.store}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{tx.item}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      {tx.category}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-slate-700">
                    {formatExactCurrency(tx.sellingPrice)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums font-semibold text-slate-900">
                    {formatNumber(tx.sold)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-slate-600">
                    {tx.stock !== null && tx.stock !== undefined ? formatNumber(tx.stock) : 'N/A'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums font-semibold text-slate-900">
                    {formatExactCurrency(tx.revenue)}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-right tabular-nums font-semibold text-emerald-600">
                    {tx.hasCostData && tx.profit !== null ? formatExactCurrency(tx.profit) : 'N/A'}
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
