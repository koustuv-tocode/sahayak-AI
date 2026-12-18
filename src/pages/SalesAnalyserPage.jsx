import { useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bot,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  RotateCcw,
  Sparkles,
  UploadCloud,
} from 'lucide-react';
import { useRetailData } from '../context/RetailDataContext';
import { computeRetailAnalytics, formatNumber } from '../utils/analyticsEngine';
import { exportSalesExcelReport, exportSalesPdfReport } from '../utils/reportExporter';
import SpreadsheetUploadMapper from '../components/salesAnalyser/SpreadsheetUploadMapper';
import SalesAnalyserDashboard from '../components/salesAnalyser/SalesAnalyserDashboard';
import InsightsAndChatbotPanel from '../components/salesAnalyser/InsightsAndChatbotPanel';
import DatasetManagerAndLedger from '../components/salesAnalyser/DatasetManagerAndLedger';

const TABS = [
  { id: 'overview', label: 'Analytics Dashboard', icon: BarChart3 },
  { id: 'upload', label: 'Upload & Column Mapper', icon: UploadCloud },
  { id: 'insights', label: 'AI Insights & Chatbot', icon: Bot },
  { id: 'datasets', label: 'Datasets & Records', icon: Database },
];

export default function SalesAnalyserPage() {
  const {
    records,
    uploadedFiles,
    selectedDatasetId,
    setSelectedDatasetId,
    removeUploadedFile,
    reanalyseUploadedFile,
    isDemoMode,
    loadDemoDataset,
    user,
  } = useRetailData();

  const [activeTab, setActiveTab] = useState('overview');
  const [filters, setFilters] = useState({
    store: 'ALL',
    category: 'ALL',
    product: 'ALL',
    startDate: '',
    endDate: '',
  });
  const [aiNarrative, setAiNarrative] = useState('');
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  // Refs for capturing Recharts SVGs directly into exported PDF reports
  const salesTrendRef = useRef(null);
  const categoryPieRef = useRef(null);
  const productSalesRef = useRef(null);
  const profitComparisonRef = useRef(null);
  const inventoryRef = useRef(null);

  const unfilteredAnalytics = useMemo(
    () => computeRetailAnalytics(records, 'ALL'),
    [records]
  );

  const filteredAnalytics = useMemo(
    () => computeRetailAnalytics(records, filters),
    [records, filters]
  );

  const allCategories = useMemo(
    () => unfilteredAnalytics.categories.map((c) => c.category),
    [unfilteredAnalytics.categories]
  );
  const allProducts = useMemo(
    () => unfilteredAnalytics.products.map((p) => p.item),
    [unfilteredAnalytics.products]
  );
  const allStores = useMemo(
    () => unfilteredAnalytics.stores.map((s) => s.store),
    [unfilteredAnalytics.stores]
  );

  function handleFilterChange(key, value) {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  function handleResetFilters() {
    setFilters({
      store: 'ALL',
      category: 'ALL',
      product: 'ALL',
      startDate: '',
      endDate: '',
    });
  }

  async function handleExportPdf() {
    if (filteredAnalytics.kpis.uniqueProducts === 0) return;
    setIsExportingPdf(true);
    try {
      await exportSalesPdfReport({
        analytics: filteredAnalytics,
        retailerName: user.storeName || user.name || 'RetailMind Retailer',
        filters,
        aiNarrative,
        chartContainers: [
          { title: 'Sales Trend Line Chart', element: salesTrendRef.current },
          { title: 'Category Revenue Share', element: categoryPieRef.current },
          { title: 'Product-Wise Sales Bar Chart', element: productSalesRef.current },
          { title: 'Profit Comparison Chart', element: profitComparisonRef.current },
          { title: 'Inventory Status Visualization', element: inventoryRef.current },
        ],
      });
    } finally {
      setIsExportingPdf(false);
    }
  }

  function handleExportExcel() {
    if (filteredAnalytics.kpis.uniqueProducts === 0) return;
    exportSalesExcelReport({
      analytics: filteredAnalytics,
      retailerName: user.storeName || user.name || 'RetailMind Retailer',
      filters,
    });
  }

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
              Retail Sales Analyser
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
              <Sparkles className="h-3 w-3" />
              RetailMind Engine
            </span>
            {isDemoMode ? (
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                Demo Mode · Sample Data
              </span>
            ) : (
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                Uploaded Retailer Data ({formatNumber(records.length)} rows)
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Upload Excel/CSV sales sheets, map custom columns, explore interactive Recharts
            analytics, ask the AI Retail Analyst, and export PDF or Excel reports.
          </p>
        </div>

        {/* Report Generation Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={filteredAnalytics.kpis.uniqueProducts === 0}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 disabled:opacity-50"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            Export Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={isExportingPdf || filteredAnalytics.kpis.uniqueProducts === 0}
            className="accent-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm disabled:opacity-50"
          >
            {isExportingPdf ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileText className="h-4 w-4" />
            )}
            Download PDF Report
          </button>
        </div>
      </div>

      {/* Module Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap gap-2">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                  isActive
                    ? 'bg-[#0A192F] text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {!isDemoMode && uploadedFiles.length > 0 && (
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500 font-medium">Dataset:</span>
            <select
              value={selectedDatasetId}
              onChange={(e) => {
                setSelectedDatasetId(e.target.value);
                handleResetFilters();
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
            >
              <option value="ALL">All Uploaded ({uploadedFiles.length})</option>
              {uploadedFiles.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.fileName}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Empty Dataset Guard */}
      {records.length === 0 && activeTab !== 'upload' && activeTab !== 'datasets' ? (
        <div className="surface-card rounded-3xl p-12 text-center">
          <Download className="mx-auto h-10 w-10 text-blue-600" />
          <h2 className="font-display mt-4 text-xl font-bold text-slate-900">
            No Dataset Active in Retail Sales Analyser
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
            Upload a retailer Excel or CSV file with flexible column mapping, or restore the sample
            4-store demo dataset to inspect all visualizations.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('upload')}
              className="accent-gradient inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold text-white"
            >
              <UploadCloud className="h-4 w-4" />
              Upload Spreadsheet
            </button>
            <button
              type="button"
              onClick={loadDemoDataset}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-4 w-4" />
              Load Demo Data
            </button>
          </div>
        </div>
      ) : (
        <>
          {activeTab === 'overview' && (
            <SalesAnalyserDashboard
              analytics={filteredAnalytics}
              filters={filters}
              onFilterChange={handleFilterChange}
              onResetFilters={handleResetFilters}
              allCategories={allCategories}
              allProducts={allProducts}
              allStores={allStores}
              chartRefs={{
                salesTrendRef,
                categoryPieRef,
                productSalesRef,
                profitComparisonRef,
                inventoryRef,
              }}
            />
          )}

          {activeTab === 'upload' && (
            <SpreadsheetUploadMapper
              onAnalysisComplete={() => {
                handleResetFilters();
                setActiveTab('overview');
              }}
            />
          )}

          {activeTab === 'insights' && (
            <InsightsAndChatbotPanel
              analytics={filteredAnalytics}
              records={records}
              filters={filters}
              aiNarrative={aiNarrative}
              onAiNarrativeUpdate={(summary) => setAiNarrative(summary)}
            />
          )}

          {activeTab === 'datasets' && (
            <DatasetManagerAndLedger
              uploadedFiles={uploadedFiles}
              selectedDatasetId={selectedDatasetId}
              onSelectDataset={(id) => {
                setSelectedDatasetId(id);
                handleResetFilters();
              }}
              onDeleteDataset={removeUploadedFile}
              onReanalyseDataset={reanalyseUploadedFile}
              isDemoMode={isDemoMode}
              onLoadDemo={loadDemoDataset}
              records={filteredAnalytics.allFilteredRecords || records}
              user={user}
            />
          )}
        </>
      )}
    </div>
  );
}
