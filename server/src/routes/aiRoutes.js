import { Router } from 'express';
import {
  buildCompactServerContext,
  generateAiNarrativeInsights,
  generateRetailAiReply,
  getAiConfigurationStatus,
} from '../services/aiService.js';
import { analyzeSalesRecords } from '../services/salesAnalysisService.js';
import {
  appendChatExchange,
  deleteChatHistoryById,
  getChatHistoryById,
  getDatasetById,
  getSalesRecords,
  listChatHistories,
} from '../services/dataStore.js';
import { requireAuth, resolveAuthorizedRetailerScope } from '../middleware/authMiddleware.js';
import { aiRateLimiter } from '../middleware/securityMiddleware.js';

const router = Router();

router.get('/status', (_req, res) => {
  return res.json(getAiConfigurationStatus());
});

router.post('/chat', aiRateLimiter, async (req, res, next) => {
  try {
    const {
      question,
      datasetContext,
      datasetId,
      retailerId,
      conversationId,
      filters = {},
      history = [],
    } = req.body || {};

    if (!question || !String(question).trim()) {
      return res.status(400).json({ error: 'Question is required.' });
    }
    const cleanQuestion = String(question).trim().slice(0, 2000);

    let verifiedContext = null;
    let activeRetailerId = null;
    let activeDatasetId = datasetId || 'ALL';
    let savedConversation = null;

    // Authenticated requests ALWAYS compute verified context from authorized backend data
    if (req.user?.isAuthenticated) {
      const scope = await resolveAuthorizedRetailerScope(req, retailerId, { allowAll: true });
      if (!scope.ok) {
        return res.status(scope.status).json({ error: scope.error });
      }
      activeRetailerId = scope.retailerId;

      let records = [];
      let retailerLabel = scope.retailer?.shopName || req.user.storeName || '';

      if (datasetId && datasetId !== 'ALL') {
        const ds = await getDatasetById(datasetId, { includeRecords: true });
        if (!ds || !scope.retailerIds.includes(ds.retailerId)) {
          return res.status(404).json({ error: 'Authorized dataset not found.' });
        }
        records = ds.records || [];
        retailerLabel = ds.storeName || retailerLabel;
        activeRetailerId = ds.retailerId;
      } else if (scope.retailerIds.length > 0) {
        records = await getSalesRecords({
          retailerIds: scope.retailerIds,
          category: filters?.category,
          startDate: filters?.startDate,
          endDate: filters?.endDate,
        });
      }

      if (records.length > 0) {
        const analysis = analyzeSalesRecords(records, filters || {});
        verifiedContext = buildCompactServerContext(analysis, records.length, retailerLabel);
      } else if (datasetContext && typeof datasetContext === 'object' && Object.keys(datasetContext).length > 0) {
        // Explicit client-provided context (e.g., Demo Mode sample dataset while logged in)
        verifiedContext = datasetContext;
      } else {
        verifiedContext = buildCompactServerContext(analyzeSalesRecords([]), 0, retailerLabel);
      }
    } else {
      // Demo / unauthenticated mode: only accept explicit client-sent demo context (never query private DB)
      verifiedContext = datasetContext && typeof datasetContext === 'object' ? datasetContext : {};
    }

    const reply = await generateRetailAiReply({
      question: cleanQuestion,
      datasetContext: verifiedContext,
      history: Array.isArray(history) ? history : [],
    });

    // Persist conversation history for authenticated users
    if (req.user?.isAuthenticated && activeRetailerId) {
      try {
        savedConversation = await appendChatExchange({
          userId: req.user.id,
          retailerId: activeRetailerId,
          datasetId: activeDatasetId,
          conversationId: conversationId || null,
          question: cleanQuestion,
          answer: reply.answer,
          provider: reply.provider,
          fallbackUsed: reply.fallbackUsed,
          highlights: reply.highlights || [],
        });
      } catch (err) {
        if (err.message?.includes('Unauthorized')) {
          return res.status(403).json({ error: err.message });
        }
        console.warn('[RetailMind AI] Failed to persist chat exchange:', err.message);
      }
    }

    return res.json({
      ...reply,
      conversationId: savedConversation?.conversationId || conversationId || null,
      retailerId: activeRetailerId,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/insights', aiRateLimiter, async (req, res, next) => {
  try {
    const { datasetContext, datasetId, retailerId, filters = {} } = req.body || {};
    let verifiedContext = datasetContext && typeof datasetContext === 'object' ? datasetContext : {};

    if (req.user?.isAuthenticated) {
      const scope = await resolveAuthorizedRetailerScope(req, retailerId, { allowAll: true });
      if (!scope.ok) return res.status(scope.status).json({ error: scope.error });

      let records = [];
      if (datasetId && datasetId !== 'ALL') {
        const ds = await getDatasetById(datasetId, { includeRecords: true });
        if (!ds || !scope.retailerIds.includes(ds.retailerId)) {
          return res.status(404).json({ error: 'Authorized dataset not found.' });
        }
        records = ds.records || [];
      } else if (scope.retailerIds.length > 0) {
        records = await getSalesRecords({ retailerIds: scope.retailerIds });
      }
      if (records.length > 0) {
        const analysis = analyzeSalesRecords(records, filters || {});
        verifiedContext = buildCompactServerContext(analysis, records.length, scope.retailer?.shopName || '');
      }
    }

    const result = await generateAiNarrativeInsights(verifiedContext);
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

router.get('/history', requireAuth, async (req, res, next) => {
  try {
    const scope = await resolveAuthorizedRetailerScope(req, req.query?.retailerId, { allowAll: true });
    if (!scope.ok) return res.status(scope.status).json({ error: scope.error });

    const retailerFilter = req.query?.retailerId && req.query.retailerId !== 'ALL' ? scope.retailerId : null;
    const conversations = await listChatHistories({
      userId: req.user.id,
      retailerId: retailerFilter,
    });
    return res.json({ conversations });
  } catch (err) {
    return next(err);
  }
});

router.get('/history/:conversationId', requireAuth, async (req, res, next) => {
  try {
    const doc = await getChatHistoryById(req.params.conversationId, req.user.id);
    if (!doc) return res.status(404).json({ error: 'Conversation not found.' });
    return res.json({ conversation: doc });
  } catch (err) {
    return next(err);
  }
});

router.delete('/history/:conversationId', requireAuth, async (req, res, next) => {
  try {
    const deleted = await deleteChatHistoryById(req.params.conversationId, req.user.id);
    if (!deleted) return res.status(404).json({ error: 'Conversation not found.' });
    return res.json({ deleted: true });
  } catch (err) {
    return next(err);
  }
});

export default router;
