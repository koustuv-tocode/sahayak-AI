import { Router } from 'express';
import multer from 'multer';
import { RetailDataset } from '../models/RetailDataset.js';
import { isMongoConnected } from '../config/db.js';
import {
  parseRowsWithMapping,
  parseSpreadsheetBuffer,
  previewSpreadsheetBuffer,
} from '../services/excelService.js';
import { analyzeSalesRecords } from '../services/salesAnalysisService.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

const inMemoryDatasets = [];

function getUserId(req) {
  return req.user?.id || 'demo-retailer-01';
}

function parseMappingBody(rawMapping) {
  if (!rawMapping) return null;
  if (typeof rawMapping === 'object') return rawMapping;
  try {
    return JSON.parse(rawMapping);
  } catch {
    return null;
  }
}

router.get('/', async (req, res) => {
  try {
    const userId = getUserId(req);
    if (isMongoConnected()) {
      const docs = await RetailDataset.find({ userId })
        .select('-rawRows')
        .sort({ createdAt: -1 })
        .lean();
      return res.json({ datasets: docs, mode: 'mongodb' });
    }
    const userDocs = inMemoryDatasets
      .filter((d) => d.userId === userId)
      .map(({ rawRows: _raw, ...rest }) => rest);
    return res.json({ datasets: userDocs, mode: 'demo-memory' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/preview', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No spreadsheet file uploaded for preview.' });
    }
    const preview = previewSpreadsheetBuffer(req.file.buffer, req.file.originalname);
    return res.json(preview);
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Failed to preview spreadsheet.' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;
    if (isMongoConnected()) {
      const doc = await RetailDataset.findOne({ _id: id, userId }).lean();
      if (!doc) return res.status(404).json({ error: 'Dataset not found.' });
      return res.json({ dataset: doc, analytics: analyzeSalesRecords(doc.records || []) });
    }
    const doc = inMemoryDatasets.find((d) => d._id === id && d.userId === userId);
    if (!doc) return res.status(404).json({ error: 'Dataset not found.' });
    return res.json({ dataset: doc, analytics: analyzeSalesRecords(doc.records || []) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No spreadsheet file uploaded.' });
    }
    const userId = getUserId(req);
    const customMapping = parseMappingBody(req.body?.columnMapping);
    const parsed = parseSpreadsheetBuffer(req.file.buffer, req.file.originalname, {
      storeName: req.body?.storeName || '',
      columnMapping: customMapping,
    });

    const analytics = analyzeSalesRecords(parsed.records);

    if (isMongoConnected()) {
      const doc = await RetailDataset.create({
        userId,
        fileName: parsed.fileName,
        fileSize: req.file.size,
        sheetName: parsed.sheetName,
        storeName: parsed.storeName,
        rowCount: parsed.records.length,
        duplicatesRemoved: parsed.duplicatesRemoved,
        emptyCellsHandled: parsed.emptyCellsHandled,
        headers: parsed.headers,
        columnMapping: parsed.columnMapping,
        previewRows: parsed.previewRows,
        rawRows: parsed.rawRows,
        recognizedColumns: parsed.recognizedColumns,
        missingColumns: parsed.missingColumns,
        missingOptionalColumns: parsed.missingOptionalColumns,
        warnings: parsed.warnings,
        hasPurchasePriceData: parsed.hasPurchasePriceData,
        hasStockData: parsed.hasStockData,
        hasDateData: parsed.hasDateData,
        hasOrderIdData: parsed.hasOrderIdData,
        dateRange: parsed.dateRange,
        records: parsed.records,
      });
      return res.status(201).json({ dataset: doc, analytics, mode: 'mongodb' });
    }

    const memDoc = {
      _id: `ds-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId,
      fileName: parsed.fileName,
      fileSize: req.file.size,
      sheetName: parsed.sheetName,
      storeName: parsed.storeName,
      rowCount: parsed.records.length,
      duplicatesRemoved: parsed.duplicatesRemoved,
      emptyCellsHandled: parsed.emptyCellsHandled,
      headers: parsed.headers,
      columnMapping: parsed.columnMapping,
      previewRows: parsed.previewRows,
      rawRows: parsed.rawRows,
      recognizedColumns: parsed.recognizedColumns,
      missingColumns: parsed.missingColumns,
      missingOptionalColumns: parsed.missingOptionalColumns,
      warnings: parsed.warnings,
      hasPurchasePriceData: parsed.hasPurchasePriceData,
      hasStockData: parsed.hasStockData,
      hasDateData: parsed.hasDateData,
      hasOrderIdData: parsed.hasOrderIdData,
      dateRange: parsed.dateRange,
      records: parsed.records,
      createdAt: new Date().toISOString(),
    };
    inMemoryDatasets.unshift(memDoc);
    return res.status(201).json({ dataset: memDoc, analytics, mode: 'demo-memory' });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Failed to parse spreadsheet.' });
  }
});

router.patch('/:id/mapping', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;
    const customMapping = parseMappingBody(req.body?.columnMapping);
    const storeName = req.body?.storeName;

    let doc = null;
    if (isMongoConnected()) {
      doc = await RetailDataset.findOne({ _id: id, userId });
    } else {
      doc = inMemoryDatasets.find((d) => d._id === id && d.userId === userId);
    }
    if (!doc) {
      return res.status(404).json({ error: 'Dataset not found.' });
    }
    if (!doc.headers?.length || !doc.rawRows?.length) {
      return res.status(400).json({ error: 'Raw spreadsheet rows unavailable for remapping.' });
    }

    const reparsed = parseRowsWithMapping({
      headers: doc.headers,
      rawRows: doc.rawRows,
      mapping: customMapping || doc.columnMapping,
      fileName: doc.fileName,
      sheetName: doc.sheetName,
      explicitStoreName: storeName ?? doc.storeName,
    });

    doc.columnMapping = reparsed.columnMapping;
    doc.recognizedColumns = reparsed.recognizedColumns;
    doc.missingColumns = reparsed.missingColumns;
    doc.missingOptionalColumns = reparsed.missingOptionalColumns;
    doc.duplicatesRemoved = reparsed.duplicatesRemoved;
    doc.emptyCellsHandled = reparsed.emptyCellsHandled;
    doc.warnings = reparsed.warnings;
    doc.hasPurchasePriceData = reparsed.hasPurchasePriceData;
    doc.hasStockData = reparsed.hasStockData;
    doc.hasDateData = reparsed.hasDateData;
    doc.hasOrderIdData = reparsed.hasOrderIdData;
    doc.dateRange = reparsed.dateRange;
    doc.rowCount = reparsed.records.length;
    doc.records = reparsed.records;

    if (isMongoConnected()) {
      await doc.save();
    }

    const analytics = analyzeSalesRecords(reparsed.records);
    return res.json({ dataset: doc, analytics });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Failed to remap dataset.' });
  }
});

router.post('/:id/reanalyse', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;
    const filters = req.body?.filters || {};

    let doc = null;
    if (isMongoConnected()) {
      doc = await RetailDataset.findOne({ _id: id, userId }).lean();
    } else {
      doc = inMemoryDatasets.find((d) => d._id === id && d.userId === userId);
    }
    if (!doc) {
      return res.status(404).json({ error: 'Dataset not found.' });
    }

    const analytics = analyzeSalesRecords(doc.records || [], filters);
    return res.json({ dataset: doc, analytics });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to reanalyse dataset.' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { id } = req.params;
    if (isMongoConnected()) {
      const deleted = await RetailDataset.findOneAndDelete({ _id: id, userId });
      if (!deleted) return res.status(404).json({ error: 'Dataset not found.' });
      return res.json({ deleted: true });
    }
    const idx = inMemoryDatasets.findIndex((d) => d._id === id && d.userId === userId);
    if (idx === -1) return res.status(404).json({ error: 'Dataset not found.' });
    inMemoryDatasets.splice(idx, 1);
    return res.json({ deleted: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
