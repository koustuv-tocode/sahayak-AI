import { Router } from 'express';
import { RetailDataset } from '../models/RetailDataset.js';
import { isMongoConnected } from '../config/db.js';
import { analyzeSalesRecords } from '../services/salesAnalysisService.js';

const router = Router();

router.get('/summary', async (req, res) => {
  try {
    const userId = req.user?.id || 'demo-retailer-01';
    if (!isMongoConnected()) {
      return res.json({
        mode: 'demo-memory',
        message: 'Analytics computed via reusable salesAnalysisService.',
      });
    }
    const datasets = await RetailDataset.find({ userId }).lean();
    const allRecords = datasets.flatMap((d) => d.records || []);
    const analysis = analyzeSalesRecords(allRecords);

    return res.json({
      mode: 'mongodb',
      datasetCount: datasets.length,
      recordCount: allRecords.length,
      ...analysis.kpis,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/analyze', async (req, res) => {
  try {
    const userId = req.user?.id || 'demo-retailer-01';
    const { datasetId, records, filters } = req.body || {};

    let targetRecords = Array.isArray(records) ? records : [];
    if (datasetId && isMongoConnected()) {
      const doc = await RetailDataset.findOne({ _id: datasetId, userId }).lean();
      if (!doc) return res.status(404).json({ error: 'Dataset not found.' });
      targetRecords = doc.records || [];
    }

    const analysis = analyzeSalesRecords(targetRecords, filters || {});
    return res.json(analysis);
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Sales analysis failed.' });
  }
});

export default router;
