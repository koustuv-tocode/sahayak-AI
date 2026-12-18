import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { getDatabaseStatus } from '../config/db.js';
import {
  createRetailer,
  createUser,
  findUserByEmail,
  findUserById,
  getAuthorizedRetailersForUser,
  revokeToken,
  toPublicUser,
  updateUser,
} from '../services/dataStore.js';
import {
  extractBearerToken,
  requireAuth,
  signAuthToken,
} from '../middleware/authMiddleware.js';
import { authRateLimiter } from '../middleware/securityMiddleware.js';

const router = Router();
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_ROUNDS = Number(process.env.BCRYPT_ROUNDS || 12);

router.post('/register', authRateLimiter, async (req, res, next) => {
  try {
    const { name, fullName, email, storeName, shopName, password, shopInfo } = req.body || {};
    const rawName = typeof name === 'string' ? name : typeof fullName === 'string' ? fullName : '';
    const rawEmail = typeof email === 'string' ? email : '';
    const rawStore = typeof storeName === 'string' ? storeName : typeof shopName === 'string' ? shopName : 'My Retail Store';
    const rawPassword = typeof password === 'string' ? password : '';
    const resolvedName = rawName.trim();
    const resolvedEmail = rawEmail.trim().toLowerCase();
    const resolvedStoreName = rawStore.trim() || 'My Retail Store';
    const resolvedPassword = rawPassword;

    if (!resolvedName || resolvedName.length < 2) {
      return res.status(400).json({ error: 'Full name (at least 2 characters) is required.' });
    }
    if (!EMAIL_REGEX.test(resolvedEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (resolvedPassword.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    const existing = await findUserByEmail(resolvedEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(resolvedPassword, BCRYPT_ROUNDS);
    const createdUser = await createUser({
      name: resolvedName,
      email: resolvedEmail,
      storeName: resolvedStoreName,
      passwordHash,
      role: 'retailer_admin',
    });

    const primaryRetailer = await createRetailer({
      ownerId: createdUser.id,
      shopName: resolvedStoreName,
      shopInfo: shopInfo || {},
    });

    const userWithRetailer = await updateUser(createdUser.id, {
      activeRetailerId: primaryRetailer.retailerId,
    });

    const userObj = userWithRetailer || { ...createdUser, activeRetailerId: primaryRetailer.retailerId };
    const token = signAuthToken(userObj);

    return res.status(201).json({
      user: userObj,
      retailer: primaryRetailer,
      retailers: [primaryRetailer],
      token,
      mode: getDatabaseStatus().mode,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', authRateLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ error: 'Email and password must be strings.' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    const rawPassword = password;

    if (!normalizedEmail || !rawPassword) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await findUserByEmail(normalizedEmail);
    if (!user || !user.passwordHash) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const match = await bcrypt.compare(rawPassword, user.passwordHash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const publicUser = toPublicUser(user);
    await updateUser(publicUser.id, { lastLoginAt: new Date() });

    let retailers = await getAuthorizedRetailersForUser(publicUser.id);
    if (retailers.length === 0) {
      const created = await createRetailer({
        ownerId: publicUser.id,
        shopName: publicUser.storeName || 'My Retail Store',
      });
      retailers = [created];
      await updateUser(publicUser.id, { activeRetailerId: created.retailerId });
      publicUser.activeRetailerId = created.retailerId;
    }

    const token = signAuthToken(publicUser);

    return res.json({
      user: publicUser,
      retailer: retailers[0],
      retailers,
      token,
      mode: getDatabaseStatus().mode,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', (req, res) => {
  const token = extractBearerToken(req);
  if (token) {
    const expMs = req.user?.tokenExp || Date.now() + 7 * 24 * 3600 * 1000;
    revokeToken(token, expMs);
  }
  return res.json({ loggedOut: true, message: 'Signed out successfully.' });
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const userDoc = await findUserById(req.user.id);
    if (!userDoc) {
      return res.status(401).json({ error: 'Account no longer exists.', code: 'UNAUTHORIZED' });
    }
    const publicUser = toPublicUser(userDoc);
    const retailers = await getAuthorizedRetailersForUser(publicUser.id);

    return res.json({
      user: publicUser,
      retailers,
      tokenExpiresAt: req.user.tokenExp ? new Date(req.user.tokenExp).toISOString() : null,
      mode: getDatabaseStatus().mode,
    });
  } catch (err) {
    return next(err);
  }
});

router.patch('/me', requireAuth, async (req, res, next) => {
  try {
    const { name, fullName, storeName, activeRetailerId } = req.body || {};
    const updates = {};
    if (name || fullName) updates.name = String(name || fullName).trim();
    if (storeName) updates.storeName = String(storeName).trim();
    if (activeRetailerId !== undefined) {
      if (activeRetailerId) {
        const retailers = await getAuthorizedRetailersForUser(req.user.id);
        if (!retailers.some((r) => r.retailerId === String(activeRetailerId))) {
          return res.status(403).json({ error: 'Cannot switch to an unauthorized retailer.' });
        }
      }
      updates.activeRetailerId = String(activeRetailerId || '');
    }

    const updated = await updateUser(req.user.id, updates);
    if (!updated) return res.status(404).json({ error: 'User not found.' });
    return res.json({ user: updated });
  } catch (err) {
    return next(err);
  }
});

export default router;
