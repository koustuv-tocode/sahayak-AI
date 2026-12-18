import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import {
  getAuthorizedRetailersForUser,
  isTokenRevoked,
  userCanAccessRetailer,
} from '../services/dataStore.js';

let ephemeralDevSecret = null;

export function getJwtSecret() {
  const configured = process.env.JWT_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable must be set in production.');
  }
  if (!ephemeralDevSecret) {
    ephemeralDevSecret =
      process.env.DEV_JWT_SECRET ||
      crypto.createHash('sha256').update(`retailmind-dev-${process.cwd()}`).digest('hex');
  }
  return ephemeralDevSecret;
}

export function extractBearerToken(req) {
  const authHeader = String(req.headers.authorization || '');
  if (!authHeader.startsWith('Bearer ')) return '';
  return authHeader.slice(7).trim();
}

export function signAuthToken(user, expiresIn = null) {
  const ttl = expiresIn || process.env.JWT_EXPIRES_IN || '7d';
  return jwt.sign(
    {
      id: String(user.id),
      email: user.email,
      storeName: user.storeName,
      role: user.role || 'retailer_admin',
    },
    getJwtSecret(),
    { expiresIn: ttl }
  );
}

/**
 * Resolves the authenticated user strictly from a valid, non-revoked JWT.
 * IMPORTANT: Never trusts `x-retailer-id` or body IDs to impersonate a retailer.
 */
export function resolveWorkspaceUser(req, _res, next) {
  const token = extractBearerToken(req);
  req.authToken = token || null;
  req.authError = null;

  if (token) {
    if (isTokenRevoked(token)) {
      req.authError = 'Session has been logged out. Please sign in again.';
      req.user = { id: null, email: '', role: 'guest', isAuthenticated: false };
      return next();
    }
    try {
      const decoded = jwt.verify(token, getJwtSecret());
      req.user = {
        id: String(decoded.id),
        email: String(decoded.email || ''),
        storeName: String(decoded.storeName || 'Retail Partner'),
        role: String(decoded.role || 'retailer_admin'),
        tokenExp: decoded.exp ? decoded.exp * 1000 : null,
        isAuthenticated: true,
      };
      return next();
    } catch (err) {
      req.authError =
        err.name === 'TokenExpiredError'
          ? 'Session expired. Please sign in again.'
          : 'Invalid authentication token.';
      req.user = { id: null, email: '', role: 'guest', isAuthenticated: false };
      return next();
    }
  }

  req.user = {
    id: null,
    email: '',
    storeName: 'Demo Guest',
    role: 'guest',
    isAuthenticated: false,
  };
  return next();
}

export function requireAuth(req, res, next) {
  if (!req.user?.isAuthenticated || !req.user?.id) {
    return res.status(401).json({
      error: req.authError || 'Authentication required to access this resource.',
      code: req.authError?.toLowerCase().includes('expired') ? 'TOKEN_EXPIRED' : 'UNAUTHORIZED',
    });
  }
  return next();
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user?.isAuthenticated) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const userRole = String(req.user.role || '').toLowerCase();
    const allowed = allowedRoles.map((r) => r.toLowerCase());
    // Treat legacy 'Retailer Admin' as equivalent to 'retailer_admin'
    const normalizedUserRole = userRole === 'retailer admin' ? 'retailer_admin' : userRole;
    if (!allowed.includes(normalizedUserRole) && !allowed.includes(userRole) && normalizedUserRole !== 'admin') {
      return res.status(403).json({ error: 'Insufficient role permissions for this action.' });
    }
    return next();
  };
}

/**
 * Verifies that the authenticated user owns or is authorized for the target retailerId.
 * Returns { ok: boolean, retailerId?, retailerIds?, retailer?, status?, error? }.
 */
export async function resolveAuthorizedRetailerScope(req, requestedRetailerId = null, options = {}) {
  const { requireOwner = false, allowAll = true } = options;
  if (!req.user?.isAuthenticated || !req.user?.id) {
    return { ok: false, status: 401, error: 'Authentication required.' };
  }

  const authorized = await getAuthorizedRetailersForUser(req.user.id);
  const authorizedIds = authorized.map((r) => r.retailerId);

  const rawRequested =
    requestedRetailerId ||
    req.query?.retailerId ||
    req.body?.retailerId ||
    req.headers['x-retailer-id'] ||
    '';
  const reqId = String(rawRequested || '').trim();

  if (!reqId || reqId === 'ALL') {
    if (!allowAll) {
      if (authorized.length === 0) {
        return { ok: false, status: 404, error: 'No retailer profile found for your account.' };
      }
      return {
        ok: true,
        retailerId: authorized[0].retailerId,
        retailer: authorized[0],
        retailerIds: authorizedIds,
        authorizedRetailers: authorized,
      };
    }
    return {
      ok: true,
      retailerId: authorized[0]?.retailerId || null,
      retailer: authorized[0] || null,
      retailerIds: authorizedIds,
      authorizedRetailers: authorized,
    };
  }

  const access = await userCanAccessRetailer(req.user.id, reqId, { requireOwner });
  if (!access.allowed) {
    return {
      ok: false,
      status: access.retailer ? 403 : 404,
      error: access.retailer
        ? 'Forbidden: you do not have permission to access this retailer.'
        : 'Retailer not found.',
    };
  }

  return {
    ok: true,
    retailerId: access.retailer.retailerId,
    retailer: access.retailer,
    retailerIds: [access.retailer.retailerId],
    authorizedRetailers: authorized,
    memberRole: access.memberRole,
  };
}
