import { Router } from 'express';
import multer from 'multer';
import { getDatabaseStatus } from '../config/db.js';
import {
  computeFileHash,
  parseRowsWithMapping,
  parseSpreadsheetBuffer,
  previewSpreadsheetBuffer,
  validateFileExtension,
  validateMimeType,
} from '../services/excelService.js';
import { analyzeSalesRecords } from '../services/salesAnalysisService.js';
import {
  countSalesRecords,
  createDatasetWithRecords,
  deleteDatasetById,
  findDatasetByHash,
  getDatasetById,
  getSalesRecords,
  listDatasets,
  updateDatasetAfterRemap,
} from '../services/dataStore.js';
import { requireAuth, resolveAuthorizedRetailerScope } from '../middleware/authMiddleware.js';

const router = Router();

const MAX_UPLOAD_BYTES = Number(process.env.MAX_UPLOAD_MB || 15) * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES },
  fileFilter(_req, file, cb) {
    if (!validateFileExtension(file.originalname)) {
      const err = new Error(`Unsupported file format "${file.originalname}". Allowed formats: .xlsx, .xls, .csv.`);
      err.status = 400;
      return cb(err, false);
    }
    if (!validateMimeType(file.mimetype, file.originalname)) {
      const err = new Error(`Invalid MIME type "${file.mimetype}" for spreadsheet upload.`);
      err.status = 400;
      return cb(err, false);
    }
    return cb(null, true);
  },
});

function parseMappingBody(rawMapping) {
  if (!rawMapping) return null;
  if (typeof rawMapping === 'object') return rawMapping;
  try {
    return JSON.parse(rawMapping);
  } catch {
    return null;
  }
}

// All dataset persistence routes strictly require authentication and retailer ownership checks
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const scope = await resolveAuthorizedRetailerScope(req, req.query?.retailerId, { allowAll: true });
    if (!scope.ok) return res.status(scope.status).json({ error: scope.error });

    const includeRecords = String(req.query?.includeRecords || 'true').toLowerCase() !== 'false';
    const datasets = await listDatasets({
      retailerIds: scope.retailerIds,
      userId: req.user.id,
      includeRecords,
    });
    return res.json({
      datasets,
      retailerId: scope.retailerId,
      mode: getDatabaseStatus().mode,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/preview', upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No spreadsheet file uploaded for preview.' });
    }
    const preview = previewSpreadsheetBuffer(req.file.buffer, req.file.originalname);
    return res.json({
      ...preview,
      fileHash: computeFileHash(req.file.buffer),
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
    });
  } catch (err) {
    err.status = err.status || 400;
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const scope = await resolveAuthorizedRetailerScope(req, null, { allowAll: true });
    if (!scope.ok) return res.status(scope.status).json({ error: scope.error });

    const doc = await getDatasetById(req.params.id, { includeRecords: true });
    if (!doc || !scope.retailerIds.includes(doc.retailerId)) {
      return res.status(404).json({ error: 'Dataset not found.' });
    }
    return res.json({ dataset: doc, analytics: analyzeSalesRecords(doc.records || []) });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id/records', async (req, res, next) => {
  try {
    const scope = await resolveAuthorizedRetailerScope(req, null, { allowAll: true });
    if (!scope.ok) return res.status(scope.status).json({ error: scope.error });

    const doc = await getDatasetById(req.params.id, { includeRecords: false });
    if (!doc || !scope.retailerIds.includes(doc.retailerId)) {
      return res.status(404).json({ error: 'Dataset not found.' });
    }
    const limit = Math.min(500, Math.max(1, Number(req.query.limit || 100)));
    const page = Math.max(1, Number(req.query.page || 1));
    const skip = (page - 1) * limit;

    const [records, total] = await Promise.all([
      getSalesRecords({
        retailerIds: [doc.retailerId],
        datasetId: doc.datasetId,
        category: req.query.category,
        startDate: req.query.startDate,
        endDate: req.query.endDate,
        limit,
        skip,
      }),
      countSalesRecords({ retailerIds: [doc.retailerId], datasetId: doc.datasetId }),
    ]);

    return res.json({
      records,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/', upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No spreadsheet file uploaded.' });
    }

    const scope = await resolveAuthorizedRetailerScope(req, req.body?.retailerId, { allowAll: false });
    if (!scope.ok) return res.status(scope.status).json({ error: scope.error });

    const fileHash = computeFileHash(req.file.buffer);
    const allowDuplicate = String(req.body?.allowDuplicate || 'false').toLowerCase() === 'true';

    if (!allowDuplicate) {
      const existing = await findDatasetByHash(scope.retailerId, fileHash);
      if (existing) {
        return res.status(409).json({
          error: `This exact file was already uploaded as "${existing.fileName}" on ${new Date(existing.uploadDate).toLocaleDateString()}.`,
          code: 'DUPLICATE_DATASET',
          existingDataset: existing,
        });
      }
    }

    const customMapping = parseMappingBody(req.body?.columnMapping);
    const parsed = parseSpreadsheetBuffer(req.file.buffer, req.file.originalname, {
      storeName: req.body?.storeName || scope.retailer?.shopName || '',
      columnMapping: customMapping,
    });

    const dataset = await createDatasetWithRecords({
      userId: req.user.id,
      retailerId: scope.retailerId,
      parsed,
      fileSize: req.file.size,
      mimeType: req.file.mimetype,
      fileHash,
      records: parsed.records,
    });

    const analytics = analyzeSalesRecords(dataset.records || []);
    return res.status(201).json({
      dataset,
      analytics,
      mode: getDatabaseStatus().mode,
    });
  } catch (err) {
    err.status = err.status || 400;
    return next(err);
  }
});

router.patch('/:id/mapping', async (req, res, next) => {
  try {
    const scope = await resolveAuthorizedRetailerScope(req, null, { allowAll: true });
    if (!scope.ok) return res.status(scope.status).json({ error: scope.error });

    const doc = await getDatasetById(req.params.id, { includeRawRows: true, includeRecords: false });
    if (!doc || !scope.retailerIds.includes(doc.retailerId)) {
      return res.status(404).json({ error: 'Dataset not found.' });
    }
    if (!doc.headers?.length || !doc.rawRows?.length) {
      return res.status(400).json({ error: 'Raw spreadsheet rows unavailable for remapping.' });
    }

    const customMapping = parseMappingBody(req.body?.columnMapping);
    const reparsed = parseRowsWithMapping({
      headers: doc.headers,
      rawRows: doc.rawRows,
      mapping: customMapping || doc.columnMapping,
      fileName: doc.fileName,
      sheetName: doc.sheetName,
      explicitStoreName: req.body?.storeName ?? doc.storeName,
    });

    const updated = await updateDatasetAfterRemap(doc.datasetId, reparsed);
    const analytics = analyzeSalesRecords(updated.records || []);
    return res.json({ dataset: updated, analytics });
  } catch (err) {
    err.status = err.status || 400;
    return next(err);
  }
});

router.post('/:id/reanalyse', async (req, res, next) => {
  try {
    const scope = await resolveAuthorizedRetailerScope(req, null, { allowAll: true });
    if (!scope.ok) return res.status(scope.status).json({ error: scope.error });

    const doc = await getDatasetById(req.params.id, { includeRecords: true });
    if (!doc || !scope.retailerIds.includes(doc.retailerId)) {
      return res.status(404).json({ error: 'Dataset not found.' });
    }

    const filters = req.body?.filters || {};
    const analytics = analyzeSalesRecords(doc.records || [], filters);
    return res.json({ dataset: doc, analytics });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const scope = await resolveAuthorizedRetailerScope(req, null, { allowAll: true });
    if (!scope.ok) return res.status(scope.status).json({ error: scope.error });

    const doc = await getDatasetById(req.params.id, { includeRecords: false });
    if (!doc || !scope.retailerIds.includes(doc.retailerId)) {
      return res.status(404).json({ error: 'Dataset not found.' });
    }
    await deleteDatasetById(doc.datasetId);
    return res.json({ deleted: true, datasetId: doc.datasetId });
  } catch (err) {
    return next(err);
  }
});

export default router;
