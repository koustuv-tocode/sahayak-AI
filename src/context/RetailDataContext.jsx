import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { generateDemoRetailDataset } from '../data/sampleRetailData';
import { computeRetailAnalytics } from '../utils/analyticsEngine';
import { parseWorkbookWithMapping } from '../utils/excelParser';
import { apiClient } from '../services/apiClient';

const RetailDataContext = createContext(null);

const DEFAULT_USER = {
  id: 'demo-retailer-01',
  name: 'Elena Vance',
  email: 'elena@retailmind.demo',
  storeName: 'MetroTech Retail Group',
  role: 'Retail Operations Lead',
  plan: 'Pro Analytics (Demo Mode)',
};

export function RetailDataProvider({ children }) {
  const initialDemo = useMemo(() => generateDemoRetailDataset(), []);

  const [stores, setStores] = useState(initialDemo.stores);
  const [records, setRecords] = useState(initialDemo.records);
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [selectedDatasetId, setSelectedDatasetId] = useState('ALL');
  const [isDemoMode, setIsDemoMode] = useState(true);
  const [selectedStore, setSelectedStore] = useState('ALL');
  const [backendStatus, setBackendStatus] = useState('checking');
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('retailmind_user');
      return saved ? JSON.parse(saved) : DEFAULT_USER;
    } catch {
      return DEFAULT_USER;
    }
  });
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return Boolean(localStorage.getItem('retailmind_user'));
  });

  const syncUserDatasetsFromBackend = useCallback(async () => {
    try {
      const res = await apiClient.getUploads();
      if (Array.isArray(res?.datasets) && res.datasets.length > 0) {
        const hydratedFiles = res.datasets.map((ds) => ({
          id: ds._id,
          backendId: ds._id,
          fileName: ds.fileName,
          fileSize: ds.fileSize || 0,
          sheetName: ds.sheetName || 'Sheet1',
          uploadedAt: ds.createdAt || new Date().toISOString(),
          headers: ds.headers || [],
          columnMapping: ds.columnMapping || {},
          stores: [
            {
              id: `store-${String(ds.storeName || ds.fileName)
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')}`,
              name: ds.storeName || ds.fileName,
              fileName: ds.fileName,
              rowCount: ds.rowCount || (ds.records?.length ?? 0),
            },
          ],
          previewHeaders: ds.headers || [],
          previewRows: ds.previewRows || [],
          rawRows: ds.rawRows || [],
          validation: {
            recognizedColumns: ds.recognizedColumns || [],
            missingRequired: ds.missingColumns || [],
            missingOptional: ds.missingOptionalColumns || [],
            totalRowsParsed: ds.rowCount || (ds.records?.length ?? 0),
            duplicatesRemoved: ds.duplicatesRemoved || 0,
            emptyCellsHandled: ds.emptyCellsHandled || 0,
            warnings: ds.warnings || [],
            hasCostData: Boolean(ds.hasPurchasePriceData),
            hasStockData: Boolean(ds.hasStockData),
            hasDateData: Boolean(ds.hasDateData),
            dateRange: ds.dateRange || { min: '', max: '' },
          },
          records: (ds.records || []).map((r, idx) => ({
            ...r,
            id: `${ds._id}-${idx}`,
            sourceFile: ds.fileName,
          })),
          recordCount: ds.rowCount || (ds.records?.length ?? 0),
        }));

        setUploadedFiles(hydratedFiles);
        setRecords(hydratedFiles.flatMap((f) => f.records));
        setStores(hydratedFiles.flatMap((f) => f.stores));
        setIsDemoMode(false);
        setSelectedDatasetId('ALL');
        setSelectedStore('ALL');
      }
    } catch {
      // Backend offline or empty; keep local state
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    apiClient
      .getHealth()
      .then((res) => {
        if (!mounted) return;
        setBackendStatus(res?.mongoConnected ? 'connected-mongo' : 'connected-memory');
        if (localStorage.getItem('retailmind_token')) {
          syncUserDatasetsFromBackend();
        }
      })
      .catch(() => {
        if (!mounted) return;
        setBackendStatus('demo-local');
      });
    return () => {
      mounted = false;
    };
  }, [syncUserDatasetsFromBackend]);

  // Records scoped to selectedDatasetId (ALL or single uploaded dataset)
  const datasetScopedRecords = useMemo(() => {
    if (isDemoMode || selectedDatasetId === 'ALL') return records;
    const match = uploadedFiles.find(
      (f) => f.id === selectedDatasetId || f.fileName === selectedDatasetId
    );
    if (!match) return records;
    if (match.records?.length) return match.records;
    return records.filter((r) => r.sourceFile === match.fileName);
  }, [isDemoMode, selectedDatasetId, records, uploadedFiles]);

  const analytics = useMemo(
    () => computeRetailAnalytics(datasetScopedRecords, selectedStore),
    [datasetScopedRecords, selectedStore]
  );

  const globalAnalytics = useMemo(
    () => computeRetailAnalytics(datasetScopedRecords, 'ALL'),
    [datasetScopedRecords]
  );

  function addUploadedWorkbook(parsed, backendDatasetId = null) {
    setRecords((prev) => {
      const base = isDemoMode ? [] : prev.filter((r) => r.sourceFile !== parsed.fileName);
      return [...base, ...parsed.records];
    });

    setStores((prev) => {
      const base = isDemoMode ? [] : prev.filter((s) => s.fileName !== parsed.fileName);
      const merged = new Map(base.map((s) => [s.id, s]));
      for (const st of parsed.stores) {
        merged.set(st.id, st);
      }
      return Array.from(merged.values());
    });

    const newId = backendDatasetId || `${parsed.fileName}-${Date.now()}`;
    setUploadedFiles((prev) => {
      const filtered = prev.filter((f) => f.fileName !== parsed.fileName);
      return [
        {
          id: newId,
          backendId: backendDatasetId,
          fileName: parsed.fileName,
          fileSize: parsed.fileSize,
          sheetName: parsed.sheetName || 'Sheet1',
          uploadedAt: new Date().toISOString(),
          headers: parsed.headers || parsed.previewHeaders || [],
          columnMapping: parsed.columnMapping || {},
          stores: parsed.stores,
          previewHeaders: parsed.previewHeaders,
          previewRows: parsed.previewRows,
          rawRows: parsed.rawRows || [],
          validation: parsed.validation,
          records: parsed.records,
          recordCount: parsed.records.length,
        },
        ...filtered,
      ];
    });

    setIsDemoMode(false);
    setSelectedDatasetId('ALL');
    setSelectedStore('ALL');
    return newId;
  }

  function removeUploadedFile(fileNameOrId) {
    const target = uploadedFiles.find(
      (f) => f.fileName === fileNameOrId || f.id === fileNameOrId
    );
    const targetName = target?.fileName || fileNameOrId;

    if (target?.backendId && backendStatus !== 'demo-local') {
      apiClient.deleteUpload(target.backendId).catch(() => {});
    }

    const remainingFiles = uploadedFiles.filter(
      (f) => f.fileName !== targetName && f.id !== fileNameOrId
    );
    setUploadedFiles(remainingFiles);

    if (remainingFiles.length === 0) {
      setRecords([]);
      setStores([]);
      setSelectedDatasetId('ALL');
      setSelectedStore('ALL');
      return;
    }

    setRecords((prev) => prev.filter((r) => r.sourceFile !== targetName));
    setStores((prev) => prev.filter((s) => s.fileName !== targetName));
    if (selectedDatasetId === target?.id || selectedDatasetId === targetName) {
      setSelectedDatasetId('ALL');
    }
    setSelectedStore('ALL');
  }

  async function reanalyseUploadedFile(datasetId, customMapping = null, storeName = null) {
    const target = uploadedFiles.find((f) => f.id === datasetId || f.fileName === datasetId);
    if (!target) return null;

    let reparsedRecords = target.records;
    let updatedValidation = target.validation;
    let updatedMapping = customMapping || target.columnMapping;

    if (target.rawRows?.length && target.headers?.length) {
      const sheetObj = {
        fileName: target.fileName,
        fileSize: target.fileSize,
        totalSheets: 1,
        sheets: [
          {
            sheetName: target.sheetName || 'Sheet1',
            headers: target.headers,
            rawRows: target.rawRows,
            sampleRows: target.previewRows || target.rawRows.slice(0, 25),
            suggestedMapping: target.columnMapping,
          },
        ],
      };

      const reparsed = parseWorkbookWithMapping(
        sheetObj,
        { [target.sheetName || 'Sheet1']: updatedMapping },
        { storeName: storeName || target.stores?.[0]?.name || '' }
      );
      reparsedRecords = reparsed.records;
      updatedValidation = reparsed.validation;
      updatedMapping = reparsed.columnMapping;

      setRecords((prev) => [
        ...prev.filter((r) => r.sourceFile !== target.fileName),
        ...reparsedRecords,
      ]);
      setStores((prev) => [
        ...prev.filter((s) => s.fileName !== target.fileName),
        ...reparsed.stores,
      ]);
      setUploadedFiles((prev) =>
        prev.map((f) =>
          f.id === target.id
            ? {
                ...f,
                columnMapping: updatedMapping,
                stores: reparsed.stores,
                validation: updatedValidation,
                records: reparsedRecords,
                recordCount: reparsedRecords.length,
                reanalysedAt: new Date().toISOString(),
              }
            : f
        )
      );
    }

    if (target.backendId && backendStatus !== 'demo-local') {
      if (customMapping) {
        await apiClient
          .remapDataset(target.backendId, customMapping, storeName)
          .catch(() => {});
      } else {
        await apiClient.reanalyseDataset(target.backendId).catch(() => {});
      }
    }

    return computeRetailAnalytics(reparsedRecords, 'ALL');
  }

  function loadDemoDataset() {
    const fresh = generateDemoRetailDataset();
    setStores(fresh.stores);
    setRecords(fresh.records);
    setUploadedFiles([]);
    setIsDemoMode(true);
    setSelectedDatasetId('ALL');
    setSelectedStore('ALL');
  }

  function clearAllData() {
    setStores([]);
    setRecords([]);
    setUploadedFiles([]);
    setIsDemoMode(false);
    setSelectedDatasetId('ALL');
    setSelectedStore('ALL');
  }

  function signInUser(userPayload, token) {
    setUser(userPayload);
    setIsAuthenticated(true);
    localStorage.setItem('retailmind_user', JSON.stringify(userPayload));
    if (token) {
      localStorage.setItem('retailmind_token', token);
    } else {
      localStorage.removeItem('retailmind_token');
    }
    // Isolate private datasets per retailer on login
    const fresh = generateDemoRetailDataset();
    setStores(fresh.stores);
    setRecords(fresh.records);
    setUploadedFiles([]);
    setIsDemoMode(true);
    setSelectedDatasetId('ALL');
    setSelectedStore('ALL');
    if (token) {
      syncUserDatasetsFromBackend();
    }
  }

  function signOutUser() {
    setUser(DEFAULT_USER);
    setIsAuthenticated(false);
    localStorage.removeItem('retailmind_user');
    localStorage.removeItem('retailmind_token');
    loadDemoDataset();
  }

  function updateUserProfile(updates) {
    const updated = { ...user, ...updates };
    setUser(updated);
    localStorage.setItem('retailmind_user', JSON.stringify(updated));
  }

  return (
    <RetailDataContext.Provider
      value={{
        stores,
        records: datasetScopedRecords,
        allRecords: records,
        uploadedFiles,
        selectedDatasetId,
        setSelectedDatasetId,
        isDemoMode,
        selectedStore,
        setSelectedStore,
        analytics,
        globalAnalytics,
        backendStatus,
        user,
        isAuthenticated,
        addUploadedWorkbook,
        removeUploadedFile,
        reanalyseUploadedFile,
        loadDemoDataset,
        clearAllData,
        signInUser,
        signOutUser,
        updateUserProfile,
      }}
    >
      {children}
    </RetailDataContext.Provider>
  );
}

export function useRetailData() {
  const ctx = useContext(RetailDataContext);
  if (!ctx) {
    throw new Error('useRetailData must be used inside RetailDataProvider');
  }
  return ctx;
}
