import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUpDown,
  Bot,
  FileSpreadsheet,
  Package,
  Search,
  Store,
  Tag,
  X,
} from 'lucide-react';
import { useRetailData } from '../context/RetailDataContext';
import {
  formatCurrency,
  formatExactCurrency,
  formatNumber,
} from '../utils/analyticsEngine';

export default function ProductsPage() {
  const { analytics, selectedStore } = useRetailData();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('revenue');
  const [sortDir, setSortDir] = useState('desc');
  const [activeProduct, setActiveProduct] = useState(null);

  const categoryOptions = useMemo(() => {
    return ['ALL', ...analytics.categories.map((c) => c.category)];
  }, [analytics.categories]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = analytics.products.filter((p) => {
      const matchesCat = categoryFilter === 'ALL' || p.category === categoryFilter;
      const matchesQuery =
        !q ||
        p.item.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });

    return [...list].sort((a, b) => {
      const mul = sortDir === 'asc' ? 1 : -1;
      if (sortBy === 'item') return a.item.localeCompare(b.item) * mul;
      return ((a[sortBy] || 0) - (b[sortBy] || 0)) * mul;
    });
  }, [analytics.products, search, categoryFilter, sortBy, sortDir]);

  function toggleSort(field) {
    if (sortBy === field) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(field);
      setSortDir('desc');
    }
  }

  function handleAskAiAboutProduct(itemName) {
    navigate('/assistant', {
      state: { prefillQuestion: `Which shop offers the lowest price for ${itemName}?` },
    });
  }

  if (analytics.products.length === 0) {
    return (
      <div className="surface-card rounded-3xl p-12 text-center">
        <Package className="mx-auto h-10 w-10 text-blue-600" />
        <h2 className="font-display mt-4 text-xl font-bold text-slate-900">
          No Products Loaded Yet
        </h2>
        <p className="mt-2 text-sm text-slate-500">
          Upload a retail spreadsheet to inspect SKU performance, margins, and multi-store prices.
        </p>
        <Link
          to="/upload"
          className="accent-gradient mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
        >
          <FileSpreadsheet className="h-4 w-4" />
          Upload Data
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
            Product Catalog &amp; Margins
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {filteredProducts.length} SKU{filteredProducts.length === 1 ? '' : 's'} shown for{' '}
            <span className="font-semibold text-slate-700">
              {selectedStore === 'ALL' ? 'All Active Stores' : selectedStore}
            </span>
            . Click any product row for multi-store price breakdown.
          </p>
        </div>

        <Link
          to="/analytics"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          View Price Comparison Matrix
        </Link>
      </div>

      {/* Filters */}
      <div className="surface-card rounded-2xl p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by product name, SKU, or category..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Tag className="h-4 w-4 text-slate-400" />
          {categoryOptions.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                categoryFilter === cat
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Products Table */}
      <div className="surface-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('item')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Product / SKU
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3">Category</th>
                <th className="px-3 py-3 text-right">Sell Price</th>
                <th className="px-3 py-3 text-right">Buy Cost</th>
                <th className="px-3 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('sold')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Sold
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-right">Unsold / Stock</th>
                <th className="px-3 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('revenue')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Revenue
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-3 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('profit')}
                    className="inline-flex items-center gap-1 hover:text-slate-900"
                  >
                    Profit
                    <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3">Lowest Shop</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProducts.map((p) => (
                <tr
                  key={p.item}
                  onClick={() => setActiveProduct(p)}
                  className="cursor-pointer hover:bg-blue-50/40 transition-colors"
                >
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{p.item}</p>
                    <p className="font-mono text-[11px] text-slate-400">{p.sku}</p>
                  </td>
                  <td className="px-3 py-3">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                      {p.category}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-slate-800">
                    {formatExactCurrency(p.avgSellingPrice)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-slate-500">
                    {p.avgPurchasePrice !== null && p.avgPurchasePrice !== undefined
                      ? formatExactCurrency(p.avgPurchasePrice)
                      : 'N/A'}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums font-semibold text-slate-900">
                    {formatNumber(p.sold)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-slate-600">
                    {p.hasStock ? `${formatNumber(p.unsold)} / ${formatNumber(p.availableStock)}` : 'N/A'}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums font-semibold text-slate-900">
                    {formatCurrency(p.revenue)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">
                    {p.hasCostData ? (
                      <>
                        <span className="font-semibold text-emerald-600">
                          {formatCurrency(p.profit)}
                        </span>
                        <span className="ml-1 text-[11px] text-slate-400">({p.marginPct}%)</span>
                      </>
                    ) : (
                      <span className="text-slate-400">N/A</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {p.lowestPriceStore ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                        {p.lowestPriceStore.store} ·{' '}
                        {formatExactCurrency(p.lowestPriceStore.sellingPrice)}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Product Detail Modal */}
      {activeProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setActiveProduct(null)}
        >
          <div
            className="surface-card w-full max-w-2xl rounded-3xl p-6 sm:p-7 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="rounded-md bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700">
                  {activeProduct.category} · {activeProduct.sku}
                </span>
                <h2 className="font-display mt-2 text-2xl font-bold text-slate-900">
                  {activeProduct.item}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveProduct(null)}
                className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[11px] text-slate-500">Total Revenue</p>
                <p className="font-display mt-1 text-lg font-bold text-slate-900">
                  {formatCurrency(activeProduct.revenue)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[11px] text-slate-500">Net Profit</p>
                <p className="font-display mt-1 text-lg font-bold text-emerald-600">
                  {formatCurrency(activeProduct.profit)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[11px] text-slate-500">Units Sold</p>
                <p className="font-display mt-1 text-lg font-bold text-slate-900">
                  {formatNumber(activeProduct.sold)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-[11px] text-slate-500">Available Stock</p>
                <p className="font-display mt-1 text-lg font-bold text-slate-900">
                  {formatNumber(activeProduct.availableStock)}
                </p>
              </div>
            </div>

            <div className="mt-6">
              <h3 className="font-display text-sm font-bold text-slate-900 mb-3">
                Store-by-Store Price &amp; Sales Breakdown
              </h3>
              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {activeProduct.stores.map((st) => {
                  const isLowest = activeProduct.lowestPriceStore?.store === st.store;
                  return (
                    <div
                      key={st.store}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs ${
                        isLowest
                          ? 'border-emerald-200 bg-emerald-50/50'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Store className="h-4 w-4 text-blue-600" />
                        <span className="font-semibold text-slate-900">{st.store}</span>
                        {isLowest && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            Lowest Price
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-5 tabular-nums">
                        <div>
                          <span className="text-slate-400 mr-1">Price:</span>
                          <span className="font-bold text-slate-900">
                            {formatExactCurrency(st.sellingPrice)}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400 mr-1">Sold:</span>
                          <span className="font-semibold text-slate-800">
                            {formatNumber(st.sold)}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400 mr-1">Stock:</span>
                          <span className="font-semibold text-slate-800">
                            {formatNumber(st.stock)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setActiveProduct(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => handleAskAiAboutProduct(activeProduct.item)}
                className="accent-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white"
              >
                <Bot className="h-3.5 w-3.5" />
                Ask AI About This SKU
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
