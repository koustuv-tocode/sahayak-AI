import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Columns3,
  Download,
  FileSpreadsheet,
  FolderUp,
  Info,
  Loader2,
  Play,
  RotateCcw,
  Store,
  Table2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  EXPECTED_SCHEMA_FIELDS,
  parseWorkbookWithMapping,
  previewRetailWorkbook,
  validateFileExtension,
} from '../../utils/excelParser';
import { formatNumber } from '../../utils/analyticsEngine';
import { downloadSampleExcelTemplate } from '../../data/sampleRetailData';
import { apiClient } from '../../services/apiClient';
import { useRetailData } from '../../context/RetailDataContext';

export default function SpreadsheetUploadMapper({ onAnalysisComplete }) {
  const { addUploadedWorkbook, backendStatus, isAuthenticated, activeRetailerId, isDemoMode, loadDemoDataset } = useRetailData();
  const fileInputRef = useRef(null);

  const [isDragging, setIsDragging] = useState(false);
  const [storeNameInput, setStoreNameInput] = useState('');
  const [progress, setProgress] = useState({ pct: 0, label: '', active: false });
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [pendingPreview, setPendingPreview] = useState(null);
  const [pendingFile, setPendingFile] = useState(null);
  const [columnMapping, setColumnMapping] = useState({});

  async function handleFileSelected(fileList) {
    const file = fileList?.[0];
    if (!file) return;

    setErrorMsg('');
    setSuccessMsg('');

    if (!validateFileExtension(file.name)) {
      setErrorMsg(
        `Unsupported format for "${file.name}". Please upload a .xlsx, .xls, or .csv file.`
      );
      return;
    }

    try {
      setProgress({ pct: 25, label: 'Validating file & reading workbook...', active: true });
      const preview = await previewRetailWorkbook(file);
      setProgress({ pct: 65, label: 'Detecting column headers & sample rows...', active: true });

      setPendingFile(file);
      setPendingPreview(preview);
      setColumnMapping({ ...preview.primarySheet.suggestedMapping });
      setProgress({ pct: 100, label: 'Preview ready — verify column mapping below.', active: false });
    } catch (err) {
      setProgress({ pct: 0, label: '', active: false });
      setErrorMsg(err.message || 'Unable to read the spreadsheet.');
    }
  }

  function handleMappingChange(fieldKey, colIndexValue) {
    setColumnMapping((prev) => {
      const next = { ...prev };
      if (colIndexValue === '') {
        delete next[fieldKey];
      } else {
        next[fieldKey] = Number(colIndexValue);
      }
      return next;
    });
  }

  async function handleConfirmAndAnalyze() {
    if (!pendingPreview) return;
    setErrorMsg('');
    setSuccessMsg('');

    // Validate minimum required fields (either item + sellingPrice + sold, or item + revenue + one of price/sold)
    const hasItem = columnMapping.item !== undefined;
    const hasPriceAndSold =
      columnMapping.sellingPrice !== undefined && columnMapping.sold !== undefined;
    const hasRevenueFallback =
      columnMapping.revenue !== undefined &&
      (columnMapping.sellingPrice !== undefined || columnMapping.sold !== undefined);

    if (!hasItem || (!hasPriceAndSold && !hasRevenueFallback)) {
      setErrorMsg(
        'Please map at least Product Name, Selling Price, and Quantity Sold (or Total Revenue with Price/Qty) before running analysis.'
      );
      return;
    }

    try {
      setProgress({ pct: 40, label: 'Cleaning empty cells & removing duplicate rows...', active: true });
      const parsed = parseWorkbookWithMapping(
        pendingPreview,
        { [pendingPreview.primarySheet.sheetName]: columnMapping },
        { storeName: storeNameInput }
      );

      setProgress({ pct: 75, label: 'Calculating sales, profit & inventory metrics...', active: true });
      let backendId = null;
      if (backendStatus !== 'demo-local' && isAuthenticated && pendingFile) {
        try {
          const res = await apiClient.uploadSpreadsheet(
            pendingFile,
            storeNameInput,
            columnMapping,
            activeRetailerId || null
          );
          backendId = res?.dataset?._id || res?.dataset?.datasetId || null;
        } catch (uploadErr) {
          if (uploadErr.code === 'DUPLICATE_DATASET') {
            setErrorMsg(uploadErr.message);
            setProgress({ pct: 0, label: '', active: false });
            return;
          }
          // Proceed cleanly with local analysis if backend upload fails transiently
        }
      }

      addUploadedWorkbook(parsed, backendId);
      setProgress({ pct: 100, label: 'Analysis complete!', active: false });
      setSuccessMsg(
        `Analyzed ${formatNumber(parsed.records.length)} validated record(s) from "${parsed.fileName}".` +
          (parsed.validation.duplicatesRemoved > 0
            ? ` Removed ${parsed.validation.duplicatesRemoved} duplicate row(s).`
            : '')
      );
      setPendingPreview(null);
      setPendingFile(null);
      if (onAnalysisComplete) onAnalysisComplete(parsed);
    } catch (err) {
      setProgress({ pct: 0, label: '', active: false });
      setErrorMsg(err.message || 'Analysis failed.');
    }
  }

  const missingRequiredFields = EXPECTED_SCHEMA_FIELDS.filter(
    (f) => f.required && columnMapping[f.key] === undefined
  );
  const missingOptionalFields = EXPECTED_SCHEMA_FIELDS.filter(
    (f) => !f.required && columnMapping[f.key] === undefined
  );

  return (
    <div className="space-y-6">
      {/* Upload Card */}
      <div className="surface-card rounded-3xl p-6 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex-1">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Retailer / Shop Name Override (optional — auto-detected from column or filename)
            </label>
            <div className="relative">
              <Store className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={storeNameInput}
                onChange={(e) => setStoreNameInput(e.target.value)}
                placeholder="e.g. UrbanMart Central or Main Street Boutique"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadSampleExcelTemplate('Sample_Retailer_Store')}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5 text-blue-600" />
              Sample .xlsx
            </button>
            {!isDemoMode && (
              <button
                type="button"
                onClick={loadDemoDataset}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Load Demo Data
              </button>
            )}
          </div>
        </div>

        {/* Drag & Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleFileSelected(e.dataTransfer?.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
          }}
          className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 text-center transition-all ${
            isDragging
              ? 'border-blue-500 bg-blue-50/70 scale-[1.01]'
              : 'border-slate-300 bg-slate-50/60 hover:border-blue-400 hover:bg-blue-50/30'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => {
              handleFileSelected(e.target.files);
              e.target.value = '';
            }}
            className="hidden"
          />

          <div className="accent-gradient mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-md shadow-blue-600/20">
            {progress.active ? (
              <Loader2 className="h-6 w-6 animate-spin" />
            ) : (
              <UploadCloud className="h-6 w-6" />
            )}
          </div>

          <h3 className="font-display mt-3 text-base font-bold text-slate-900">
            Drop your retailer Excel (.xlsx, .xls) or CSV file here
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Flexible column formats supported — preview rows and map columns before running analysis.
          </p>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              fileInputRef.current?.click();
            }}
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 shadow-xs hover:bg-slate-50"
          >
            <FolderUp className="h-4 w-4 text-blue-600" />
            Browse Files
          </button>
        </div>

        {/* Upload Progress Bar */}
        {progress.pct > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>{progress.label}</span>
              <span className="tabular-nums text-blue-600">{progress.pct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="accent-gradient h-full rounded-full transition-all duration-300"
                style={{ width: `${progress.pct}%` }}
              />
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
            <div>
              <p className="font-semibold">Validation Error</p>
              <p className="mt-0.5">{errorMsg}</p>
            </div>
          </div>
        )}

        {successMsg && (
          <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
            <div>
              <p className="font-semibold">Analysis Complete</p>
              <p className="mt-0.5">{successMsg}</p>
            </div>
          </div>
        )}
      </div>

      {/* Interactive Column Mapper & Spreadsheet Preview */}
      {pendingPreview && (
        <div className="surface-card rounded-3xl p-6 space-y-6 border-2 border-blue-200">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
                <Columns3 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Map Columns for {pendingPreview.fileName}
                </h3>
                <p className="text-xs text-slate-500">
                  {formatNumber(pendingPreview.primarySheet.rawRows.length)} data rows detected ·{' '}
                  {pendingPreview.primarySheet.headers.length} columns found in sheet{' '}
                  <span className="font-semibold text-slate-700">
                    {pendingPreview.primarySheet.sheetName}
                  </span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setPendingPreview(null);
                setPendingFile(null);
              }}
              className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-50"
              title="Cancel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Missing Column Warnings */}
          {(missingRequiredFields.length > 0 || missingOptionalFields.length > 0) && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900 space-y-1.5">
              <div className="flex items-center gap-2 font-semibold">
                <Info className="h-4 w-4 text-amber-600" />
                Column Detection Diagnostics
              </div>
              {missingRequiredFields.length > 0 && (
                <p className="text-rose-700 font-medium">
                  Required fields currently unmapped: {missingRequiredFields.map((f) => f.label).join(', ')}
                </p>
              )}
              {missingOptionalFields.length > 0 && (
                <p>
                  Optional fields not detected: {missingOptionalFields.map((f) => f.label).join(', ')}.
                  {columnMapping.purchasePrice === undefined &&
                    ' Without Purchase Price, Gross Profit and Margin % will be marked N/A.'}
                </p>
              )}
            </div>
          )}

          {/* Column Mapping Grid */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {EXPECTED_SCHEMA_FIELDS.map((field) => {
              const mappedIdx = columnMapping[field.key];
              const isMapped = mappedIdx !== undefined;
              return (
                <div
                  key={field.key}
                  className={`rounded-2xl border p-3.5 text-xs transition ${
                    isMapped
                      ? 'border-emerald-200 bg-emerald-50/30'
                      : field.required
                      ? 'border-rose-200 bg-rose-50/30'
                      : 'border-slate-200 bg-slate-50/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-semibold text-slate-800">{field.label}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        isMapped
                          ? 'bg-emerald-100 text-emerald-700'
                          : field.required
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {isMapped ? 'Mapped' : field.required ? 'Required' : 'Optional'}
                    </span>
                  </div>
                  <select
                    value={isMapped ? String(mappedIdx) : ''}
                    onChange={(e) => handleMappingChange(field.key, e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                  >
                    <option value="">— Not Mapped —</option>
                    {pendingPreview.primarySheet.headers.map((header, idx) => (
                      <option key={`${header}-${idx}`} value={idx}>
                        {header}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>

          {/* Sample Rows Preview */}
          <div className="rounded-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between bg-slate-50 px-4 py-3 border-b border-slate-200">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <Table2 className="h-4 w-4 text-blue-600" />
                Spreadsheet Sample Preview (First {Math.min(10, pendingPreview.primarySheet.sampleRows.length)} Rows)
              </div>
              <span className="text-[11px] text-slate-500">
                Empty cells &amp; duplicates are cleaned automatically on analysis
              </span>
            </div>
            <div className="max-h-72 overflow-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-white text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2.5">#</th>
                    {pendingPreview.primarySheet.headers.map((h, i) => (
                      <th key={i} className="whitespace-nowrap px-3 py-2.5">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pendingPreview.primarySheet.sampleRows.slice(0, 10).map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-400">{rIdx + 1}</td>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="whitespace-nowrap px-3 py-2 text-slate-700">
                          {String(cell ?? '') || <span className="text-slate-300 italic">empty</span>}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                setPendingPreview(null);
                setPendingFile(null);
              }}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmAndAnalyze}
              className="accent-gradient inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold text-white shadow-sm"
            >
              <Play className="h-3.5 w-3.5" />
              Confirm Mapping &amp; Run Sales Analysis
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
