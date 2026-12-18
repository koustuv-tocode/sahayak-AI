import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FolderUp,
  Info,
  Loader2,
  RefreshCw,
  RotateCcw,
  Store,
  Table2,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { useRetailData } from '../context/RetailDataContext';
import {
  EXPECTED_SCHEMA_FIELDS,
  parseRetailWorkbook,
  validateFileExtension,
} from '../utils/excelParser';
import { downloadSampleExcelTemplate } from '../data/sampleRetailData';
import { apiClient } from '../services/apiClient';
import { formatNumber } from '../utils/analyticsEngine';

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function UploadPage() {
  const {
    uploadedFiles,
    stores,
    isDemoMode,
    addUploadedWorkbook,
    removeUploadedFile,
    loadDemoDataset,
    clearAllData,
    backendStatus,
    isAuthenticated,
    activeRetailerId,
  } = useRetailData();

  const fileInputRef = useRef(null);
  const replaceInputRef = useRef(null);

  const [isDragging, setIsDragging] = useState(false);
  const [storeNameInput, setStoreNameInput] = useState('');
  const [processingStatus, setProcessingStatus] = useState({ state: 'idle', message: '' });
  const [errorMsg, setErrorMsg] = useState('');
  const [selectedPreviewFile, setSelectedPreviewFile] = useState(null);
  const [replacingFileName, setReplacingFileName] = useState(null);

  const activePreview =
    uploadedFiles.find((f) => f.fileName === selectedPreviewFile) || uploadedFiles[0] || null;

  async function processFiles(fileList, replaceTarget = null) {
    const files = Array.from(fileList || []);
    if (!files.length) return;

    setErrorMsg('');

    for (const file of files) {
      if (!validateFileExtension(file.name)) {
        setErrorMsg(
          `Invalid file format for "${file.name}". Only .xlsx, .xls, and .csv spreadsheets are supported.`
        );
        return;
      }
    }

    setProcessingStatus({
      state: 'processing',
      message: `Parsing ${files.length} file${files.length > 1 ? 's' : ''} with SheetJS & validating columns...`,
    });

    try {
      if (replaceTarget) {
        removeUploadedFile(replaceTarget);
      }

      let importedCount = 0;
      let totalRows = 0;
      let lastFileName = null;

      for (const file of files) {
        const parsed = await parseRetailWorkbook(file, { storeName: storeNameInput });
        let backendDatasetId = null;

        // Persist to backend database when authenticated & API is reachable
        if (backendStatus !== 'demo-local' && isAuthenticated) {
          try {
            const res = await apiClient.uploadSpreadsheet(
              file,
              storeNameInput,
              null,
              activeRetailerId || null
            );
            backendDatasetId = res?.dataset?._id || res?.dataset?.datasetId || null;
          } catch (uploadErr) {
            if (uploadErr.code === 'DUPLICATE_DATASET') {
              setErrorMsg(uploadErr.message);
              setProcessingStatus({ state: 'error', message: '' });
              return;
            }
          }
        }

        addUploadedWorkbook(parsed, backendDatasetId);
        importedCount += 1;
        totalRows += parsed.records.length;
        lastFileName = parsed.fileName;
      }

      setSelectedPreviewFile(lastFileName);
      setReplacingFileName(null);
      setProcessingStatus({
        state: 'success',
        message: `Processed ${importedCount} spreadsheet${importedCount > 1 ? 's' : ''} (${formatNumber(
          totalRows
        )} product rows). Dashboard, Analytics, and AI Assistant are now updated.`,
      });
    } catch (err) {
      setProcessingStatus({ state: 'error', message: '' });
      setErrorMsg(err.message || 'Unable to parse the selected spreadsheet.');
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer?.files?.length) {
      processFiles(e.dataTransfer.files);
    }
  }

  function handleReplaceClick(fileName) {
    setReplacingFileName(fileName);
    replaceInputRef.current?.click();
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">
            Excel &amp; CSV Data Upload
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Upload retail sales &amp; inventory workbooks from one or multiple shops to populate your
            dashboards and AI Assistant.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => downloadSampleExcelTemplate('Sample_Retailer_Store')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4 text-blue-600" />
            Download Sample .xlsx
          </button>
            <Link
              to="/sales-analyser"
              className="accent-gradient inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm"
            >
              Open Sales Analyser
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Dashboard
            </Link>
        </div>
      </div>

      {/* Upload Dropzone + Schema Guide */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="surface-card rounded-3xl p-6 lg:col-span-8 space-y-5">
          {/* Optional Store Name Override */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex-1">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Store / Shop Label (optional — auto-detected from sheet or filename)
              </label>
              <div className="relative">
                <Store className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={storeNameInput}
                  onChange={(e) => setStoreNameInput(e.target.value)}
                  placeholder="e.g. MetroTech Hub or Downtown Branch"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3.5 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              {!isDemoMode && (
                <button
                  type="button"
                  onClick={loadDemoDataset}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore Demo
                </button>
              )}
              {(uploadedFiles.length > 0 || stores.length > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    clearAllData();
                    setProcessingStatus({ state: 'idle', message: '' });
                    setErrorMsg('');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear All
                </button>
              )}
            </div>
          </div>

          {/* Drag and Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
            }}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-8 sm:p-12 text-center transition-all ${
              isDragging
                ? 'border-blue-500 bg-blue-50/70 scale-[1.01]'
                : 'border-slate-300 bg-slate-50/60 hover:border-blue-400 hover:bg-blue-50/30'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".xlsx,.xls,.csv"
              onChange={(e) => {
                processFiles(e.target.files);
                e.target.value = '';
              }}
              className="hidden"
            />
            <input
              ref={replaceInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={(e) => {
                if (e.target.files?.length) {
                  processFiles(e.target.files, replacingFileName);
                }
                e.target.value = '';
              }}
              className="hidden"
            />

            <div className="accent-gradient mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-white shadow-lg shadow-blue-600/20">
              {processingStatus.state === 'processing' ? (
                <Loader2 className="h-7 w-7 animate-spin" />
              ) : (
                <UploadCloud className="h-7 w-7" />
              )}
            </div>

            <h2 className="font-display mt-4 text-lg font-bold text-slate-900">
              Drag &amp; drop your Excel or CSV spreadsheets here
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              Supports <span className="font-semibold text-slate-700">.xlsx</span>,{' '}
              <span className="font-semibold text-slate-700">.xls</span>, and{' '}
              <span className="font-semibold text-slate-700">.csv</span> — upload one or multiple
              stores at once.
            </p>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
              className="mt-5 inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-xs font-semibold text-slate-800 shadow-xs hover:bg-slate-50"
            >
              <FolderUp className="h-4 w-4 text-blue-600" />
              Browse Files
            </button>
          </div>

          {/* Status Banners */}
          {errorMsg && (
            <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
              <div>
                <p className="font-semibold">File Validation Error</p>
                <p className="mt-0.5">{errorMsg}</p>
              </div>
            </div>
          )}

          {processingStatus.state === 'success' && (
            <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
              <div>
                <p className="font-semibold">Upload &amp; Processing Complete</p>
                <p className="mt-0.5">{processingStatus.message}</p>
              </div>
            </div>
          )}
        </div>

        {/* Supported Columns Guide */}
        <div className="surface-card rounded-3xl p-6 lg:col-span-4 space-y-4">
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 text-blue-600" />
            <h2 className="font-display text-base font-bold text-slate-900">
              Expected Retail Columns
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-slate-500">
            RetailMind AI automatically maps flexible header aliases (e.g. &ldquo;Item Name&rdquo;,
            &ldquo;Unit Price&rdquo;, &ldquo;Qty Sold&rdquo;). Required fields are marked below.
          </p>
          <div className="space-y-2">
            {EXPECTED_SCHEMA_FIELDS.map((field) => {
              const matched = activePreview?.validation?.recognizedColumns?.includes(field.key);
              return (
                <div
                  key={field.key}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2 text-xs"
                >
                  <span className="font-medium text-slate-700">{field.label}</span>
                  {activePreview ? (
                    matched ? (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        Detected
                      </span>
                    ) : field.required ? (
                      <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                        Missing
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                        Optional
                      </span>
                    )
                  ) : (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        field.required
                          ? 'bg-blue-50 text-blue-700'
                          : 'bg-slate-200/70 text-slate-600'
                      }`}
                    >
                      {field.required ? 'Required' : 'Optional'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Uploaded Files List & Validation Diagnostics */}
      {uploadedFiles.length > 0 && (
        <div className="surface-card rounded-3xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Uploaded Files ({uploadedFiles.length})
              </h2>
              <p className="text-xs text-slate-500">
                Select a file to inspect its column validation report and raw spreadsheet preview.
              </p>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {uploadedFiles.map((file) => {
              const isSelected = activePreview?.fileName === file.fileName;
              const hasMissingReq = file.validation.missingRequired.length > 0;
              return (
                <div
                  key={file.id}
                  onClick={() => setSelectedPreviewFile(file.fileName)}
                  className={`cursor-pointer rounded-2xl border p-4 transition-all ${
                    isSelected
                      ? 'border-blue-500 bg-blue-50/40 shadow-sm'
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
                        <p className="text-xs text-slate-500 mt-0.5">
                          {formatBytes(file.fileSize)} · {formatNumber(file.recordCount)} rows ·{' '}
                          {file.stores.map((s) => s.name).join(', ')}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleReplaceClick(file.fileName);
                        }}
                        title="Replace file"
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeUploadedFile(file.fileName);
                        }}
                        title="Remove file"
                        className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Validation Pills */}
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">
                      {file.validation.recognizedColumns.length} columns mapped
                    </span>
                    {hasMissingReq ? (
                      <span className="rounded-full bg-rose-50 px-2.5 py-0.5 font-semibold text-rose-700">
                        Missing required: {file.validation.missingRequired.join(', ')}
                      </span>
                    ) : (
                      <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-semibold text-blue-700">
                        All required columns valid
                      </span>
                    )}
                    {file.validation.missingOptional.length > 0 && (
                      <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-medium text-amber-800">
                        Missing optional: {file.validation.missingOptional.slice(0, 3).join(', ')}
                        {file.validation.missingOptional.length > 3 ? '…' : ''}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Spreadsheet Data Preview Table */}
      {activePreview && (
        <div className="surface-card rounded-3xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
            <div className="flex items-center gap-2.5">
              <Table2 className="h-5 w-5 text-blue-600" />
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Spreadsheet Preview: {activePreview.fileName}
                </h2>
                <p className="text-xs text-slate-500">
                  Showing first {activePreview.previewRows.length} rows directly from the uploaded
                  sheet
                </p>
              </div>
            </div>
            {activePreview.validation.warnings?.length > 0 && (
              <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                {activePreview.validation.warnings.length} row warning(s)
              </span>
            )}
          </div>

          {activePreview.validation.warnings?.length > 0 && (
            <div className="border-b border-amber-100 bg-amber-50/70 px-6 py-3 text-xs text-amber-900 space-y-1">
              {activePreview.validation.warnings.map((w, idx) => (
                <p key={idx}>• {w}</p>
              ))}
            </div>
          )}

          <div className="max-h-[420px] overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-600 shadow-xs">
                <tr>
                  <th className="px-4 py-3 text-slate-400">#</th>
                  {activePreview.previewHeaders.map((header, idx) => (
                    <th key={idx} className="whitespace-nowrap px-4 py-3">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activePreview.previewRows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-400">
                      {rIdx + 1}
                    </td>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="whitespace-nowrap px-4 py-2.5 text-slate-700">
                        {String(cell ?? '') || '—'}
                      </td>
                    ))}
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
