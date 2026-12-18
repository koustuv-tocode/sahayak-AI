import { Router } from 'express';
import { getDatabaseStatus } from '../config/db.js';
import { analyzeSalesRecords } from '../services/salesAnalysisService.js';
import { getDatasetById, getSalesRecords, listDatasets } from '../services/dataStore.js';
import { requireAuth, resolveAuthorizedRetailerScope } from '../middleware/authMiddleware.js';

const router = Router();

function extractFiltersFromRequest(req) {
  const src = req.method === 'GET' ? req.query : req.body?.filters || req.body || {};
  return {
    store: src.store || 'ALL',
    category: src.category || 'ALL',
    product: src.product || 'ALL',
    startDate: src.startDate || '',
    endDate: src.endDate || '',
  };
}

async function loadScopedAnalytics(req, { requestedRetailerId = null, datasetId = null } = {}) {
  const scope = await resolveAuthorizedRetailerScope(req, requestedRetailerId, { allowAll: true });
  if (!scope.ok) return scope;

  let records = [];
  if (datasetId && datasetId !== 'ALL') {
    const ds = await getDatasetById(datasetId, { includeRecords: true });
    if (!ds || !scope.retailerIds.includes(ds.retailerId)) {
      return { ok: false, status: 404, error: 'Dataset not found.' };
    }
    records = ds.records || [];
  } else {
    records = await getSalesRecords({ retailerIds: scope.retailerIds });
  }

  const filters = extractFiltersFromRequest(req);
  const analysis = analyzeSalesRecords(records, filters);
  return {
    ok: true,
    scope,
    records,
    filters,
    analysis,
  };
}

router.get('/summary', requireAuth, async (req, res, next) => {
  try {
    const result = await loadScopedAnalytics(req, { datasetId: req.query.datasetId });
    if (!result.ok) return res.status(result.status).json({ error: result.error });

    const datasets = await listDatasets({ retailerIds: result.scope.retailerIds, includeRecords: false });
    return res.json({
      mode: getDatabaseStatus().mode,
      datasetCount: datasets.length,
      recordCount: result.records.length,
      ...result.analysis.kpis,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/dashboard', requireAuth, async (req, res, next) => {
  try {
    const result = await loadScopedAnalytics(req, { datasetId: req.query.datasetId });
    if (!result.ok) return res.status(result.status).json({ error: result.error });
    return res.json({
      mode: getDatabaseStatus().mode,
      filters: result.filters,
      ...result.analysis,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/products', requireAuth, async (req, res, next) => {
  try {
    const result = await loadScopedAnalytics(req, { datasetId: req.query.datasetId });
    if (!result.ok) return res.status(result.status).json({ error: result.error });
    return res.json({
      products: result.analysis.products,
      top10BestSelling: result.analysis.top10BestSelling,
      top10RevenueProducts: result.analysis.top10RevenueProducts,
      top10ProfitProducts: result.analysis.top10ProfitProducts,
      bottom10SlowMoving: result.analysis.bottom10SlowMoving,
      zeroSalesProducts: result.analysis.performance.zeroSalesProducts,
      lossGeneratingProducts: result.analysis.performance.lossGeneratingProducts,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/trends', requireAuth, async (req, res, next) => {
  try {
    const result = await loadScopedAnalytics(req, { datasetId: req.query.datasetId });
    if (!result.ok) return res.status(result.status).json({ error: result.error });
    return res.json({
      dailyTrends: result.analysis.dailyTrends,
      weeklyTrends: result.analysis.weeklyTrends,
      monthlyTrends: result.analysis.monthlyTrends,
      periodComparison: result.analysis.periodComparison,
      categories: result.analysis.categories,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/profit', requireAuth, async (req, res, next) => {
  try {
    const result = await loadScopedAnalytics(req, { datasetId: req.query.datasetId });
    if (!result.ok) return res.status(result.status).json({ error: result.error });
    return res.json({
      hasCostData: result.analysis.kpis.hasCostData,
      partialCostData: result.analysis.kpis.partialCostData,
      totalRevenue: result.analysis.kpis.totalRevenue,
      totalPurchaseCost: result.analysis.kpis.totalPurchaseCost,
      grossProfit: result.analysis.kpis.grossProfit,
      profitMarginPct: result.analysis.kpis.profitMarginPct,
      top10ProfitProducts: result.analysis.top10ProfitProducts,
      lossGeneratingProducts: result.analysis.performance.lossGeneratingProducts,
      categories: result.analysis.categories,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/inventory', requireAuth, async (req, res, next) => {
  try {
    const result = await loadScopedAnalytics(req, { datasetId: req.query.datasetId });
    if (!result.ok) return res.status(result.status).json({ error: result.error });
    return res.json(result.analysis.inventory);
  } catch (err) {
    return next(err);
  }
});

router.get('/price-comparison', requireAuth, async (req, res, next) => {
  try {
    const result = await loadScopedAnalytics(req, { datasetId: req.query.datasetId });
    if (!result.ok) return res.status(result.status).json({ error: result.error });
    const comparableOnly = String(req.query.comparableOnly || 'false').toLowerCase() === 'true';
    const items = comparableOnly
      ? result.analysis.priceComparison.filter((p) => p.comparableStoreCount >= 2)
      : result.analysis.priceComparison;
    return res.json({ priceComparison: items });
  } catch (err) {
    return next(err);
  }
});

router.post('/compare-stores', requireAuth, async (req, res, next) => {
  try {
    const scope = await resolveAuthorizedRetailerScope(req, null, { allowAll: true });
    if (!scope.ok) return res.status(scope.status).json({ error: scope.error });

    const requestedIds = Array.isArray(req.body?.retailerIds) && req.body.retailerIds.length > 0
      ? req.body.retailerIds.map(String)
      : scope.retailerIds;

    // Strictly verify every requested retailer belongs to this authenticated user
    const unauthorized = requestedIds.filter((id) => !scope.retailerIds.includes(id));
    if (unauthorized.length > 0) {
      return res.status(403).json({
        error: 'Forbidden: one or more requested stores are not authorized for your account.',
      });
    }

    const records = await getSalesRecords({ retailerIds: requestedIds });
    const filters = extractFiltersFromRequest(req);
    const analysis = analyzeSalesRecords(records, filters);

    return res.json({
      comparedRetailerIds: requestedIds,
      stores: analysis.stores,
      priceComparison: analysis.priceComparison.filter((p) => p.comparableStoreCount >= 2),
      kpis: analysis.kpis,
    });
  } catch (err) {
    return next(err);
  }
});

// Deterministic stateless analysis endpoint (used by both authenticated workspaces and explicit Demo Mode)
router.post('/analyze', async (req, res, next) => {
  try {
    const { datasetId, retailerId, records, filters } = req.body || {};

    if (datasetId && datasetId !== 'ALL') {
      if (!req.user?.isAuthenticated) {
        return res.status(401).json({ error: 'Authentication required to analyze saved datasets.' });
      }
      const result = await loadScopedAnalytics(req, { requestedRetailerId: retailerId, datasetId });
      if (!result.ok) return res.status(result.status).json({ error: result.error });
      return res.json(result.analysis);
    }

    const targetRecords = Array.isArray(records) ? records : [];
    const analysis = analyzeSalesRecords(targetRecords, filters || {});
    return res.json(analysis);
  } catch (err) {
    return next(err);
  }
});

export default router;
