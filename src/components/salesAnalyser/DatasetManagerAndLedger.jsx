import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Database,
  FileSpreadsheet,
  RefreshCw,
  RotateCcw,
  Search,
  Store,
  Trash2,
} from 'lucide-react';
import { formatExactCurrency, formatNumber } from '../../utils/analyticsEngine';

export default function DatasetManagerAndLedger({
  uploadedFiles,
  selectedDatasetId,
  onSelectDataset,
  onDeleteDataset,
  onReanalyseDataset,
  isDemoMode,
  onLoadDemo,
  records,
  user,
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [reanalysingId, setReanalysingId] = useState(null);
  const [statusNotice, setStatusNotice] = useState('');

  const filteredRecords = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const sorted = [...records].sort((a, b) =>
      (b.date || '').localeCompare(a.date || '') || b.revenue - a.revenue
    );
    if (!q) return sorted.slice(0, 100);
    return sorted
      .filter(
        (r) =>
          String(r.item || '').toLowerCase().includes(q) ||
          String(r.category || '').toLowerCase().includes(q) ||
          String(r.store || '').toLowerCase().includes(q) ||
          String(r.sku || '').toLowerCase().includes(q) ||
          String(r.date || '').toLowerCase().includes(q)
      )
      .slice(0, 100);
  }, [records, searchTerm]);

  async function handleReanalyse(file) {
    setReanalysingId(file.id);
    setStatusNotice('');
    try {
      await onReanalyseDataset(file.id);
      setStatusNotice(`Reanalysed "${file.fileName}" (${formatNumber(file.recordCount)} rows).`);
    } finally {
      setReanalysingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Retailer Dataset History & Selection */}
      <div className="surface-card rounded-3xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Retailer Datasets &amp; Upload History
              </h2>
              <p className="text-xs text-slate-500">
                Private workspace for <strong className="text-slate-700">{user.name}</strong> (
                {user.storeName}) — switch, reanalyse, or delete datasets
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {uploadedFiles.length > 0 && (
              <button
                type="button"
                onClick={() => onSelectDataset('ALL')}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  selectedDatasetId === 'ALL'
                    ? 'bg-blue-600 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                All Uploaded ({uploadedFiles.length})
              </button>
            )}
            {!isDemoMode && (
              <button
                type="button"
                onClick={onLoadDemo}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Switch to Demo Data
              </button>
            )}
          </div>
        </div>

        {statusNotice && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            {statusNotice}
          </div>
        )}

        {isDemoMode ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900">
            Currently viewing the <strong>4-Store Demo Dataset</strong>. Upload your own Excel or
            CSV file in the <strong>Upload &amp; Column Mapping</strong> tab to create private
            retailer datasets.
          </div>
        ) : uploadedFiles.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
            No uploaded datasets yet. Upload an Excel or CSV file to build your upload history.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {uploadedFiles.map((file) => {
              const isActive = selectedDatasetId === file.id || selectedDatasetId === file.fileName;
              return (
                <div
                  key={file.id}
                  onClick={() => onSelectDataset(file.id)}
                  className={`cursor-pointer rounded-2xl border p-4 transition ${
                    isActive
                      ? 'border-blue-500 bg-blue-50/50 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
                        <FileSpreadsheet className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {file.fileName}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {formatNumber(file.recordCount)} rows · Uploaded{' '}
                          {new Date(file.uploadedAt).toLocaleDateString()}
                        </p>
                        {file.validation?.dateRange?.min && (
                          <p className="text-[11px] text-slate-400">
                            Dates: {file.validation.dateRange.min} → {file.validation.dateRange.max}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleReanalyse(file);
                        }}
                        title="Reanalyse dataset"
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${
                            reanalysingId === file.id ? 'animate-spin text-blue-600' : ''
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteDataset(file.id);
                        }}
                        title="Delete dataset"
                        className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Date-Wise Sales Records Table */}
      <div className="surface-card rounded-3xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              Date-Wise Sales Records
            </h3>
            <p className="text-xs text-slate-500">
              Showing {filteredRecords.length} of {formatNumber(records.length)} active records
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search date, product, SKU, store..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-xs text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="max-h-[460px] overflow-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Date</th>
                <th className="px-4 py-3">Store</th>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Sell Price</th>
                <th className="px-4 py-3 text-right">Buy Price</th>
                <th className="px-4 py-3 text-right">Sold</th>
                <th className="px-4 py-3 text-right">Stock</th>
                <th className="px-4 py-3 text-right">Revenue</th>
                <th className="px-5 py-3 text-right">Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRecords.map((tx, idx) => (
                <tr key={tx.id || idx} className="hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-5 py-2.5 font-mono text-[11px] text-slate-500">
                    {tx.date || '—'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-slate-700 font-medium">
                    <span className="inline-flex items-center gap-1">
                      <Store className="h-3 w-3 text-blue-500" />
                      {tx.store}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-slate-900">{tx.item}</td>
                  <td className="px-4 py-2.5 text-slate-600">{tx.category}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums">
                    {formatExactCurrency(tx.sellingPrice)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums text-slate-500">
                    {tx.purchasePrice !== null && tx.purchasePrice !== undefined
                      ? formatExactCurrency(tx.purchasePrice)
                      : 'N/A'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums font-semibold">
                    {formatNumber(tx.sold)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums text-slate-600">
                    {tx.stock !== null && tx.stock !== undefined ? formatNumber(tx.stock) : 'N/A'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums font-semibold text-slate-900">
                    {formatExactCurrency(tx.revenue)}
                  </td>
                  <td className="whitespace-nowrap px-5 py-2.5 text-right tabular-nums font-semibold">
                    {tx.hasCostData && tx.profit !== null ? (
                      <span className={tx.profit < 0 ? 'text-rose-600' : 'text-emerald-600'}>
                        {formatExactCurrency(tx.profit)}
                      </span>
                    ) : (
                      <span className="text-slate-400">N/A</span>
                    )}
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
