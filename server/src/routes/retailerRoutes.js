import { Router } from 'express';
import {
  createRetailer,
  deleteRetailer,
  getAuthorizedRetailersForUser,
  updateRetailer,
  userCanAccessRetailer,
} from '../services/dataStore.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const retailers = await getAuthorizedRetailersForUser(req.user.id);
    return res.json({ retailers });
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { shopName, storeName, shopInfo } = req.body || {};
    const resolvedName = String(shopName || storeName || '').trim();
    if (!resolvedName || resolvedName.length < 2) {
      return res.status(400).json({ error: 'Shop name (at least 2 characters) is required.' });
    }
    const retailer = await createRetailer({
      ownerId: req.user.id,
      shopName: resolvedName,
      shopInfo: shopInfo || {},
    });
    return res.status(201).json({ retailer });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const access = await userCanAccessRetailer(req.user.id, req.params.id);
    if (!access.allowed) {
      return res.status(access.retailer ? 403 : 404).json({
        error: access.retailer ? 'Forbidden: you cannot access this retailer.' : 'Retailer not found.',
      });
    }
    return res.json({ retailer: access.retailer, memberRole: access.memberRole });
  } catch (err) {
    return next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const access = await userCanAccessRetailer(req.user.id, req.params.id, { requireOwner: false });
    if (!access.allowed) {
      return res.status(access.retailer ? 403 : 404).json({
        error: access.retailer ? 'Forbidden: you cannot modify this retailer.' : 'Retailer not found.',
      });
    }
    if (access.memberRole === 'viewer') {
      return res.status(403).json({ error: 'Viewers cannot modify retailer profiles.' });
    }
    const updated = await updateRetailer(req.params.id, req.body || {});
    return res.json({ retailer: updated });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const access = await userCanAccessRetailer(req.user.id, req.params.id, { requireOwner: true });
    if (!access.allowed) {
      return res.status(access.retailer ? 403 : 404).json({
        error: access.retailer ? 'Only the store owner can delete this retailer.' : 'Retailer not found.',
      });
    }
    await deleteRetailer(req.params.id);
    return res.json({ deleted: true });
  } catch (err) {
    return next(err);
  }
});

export default router;
