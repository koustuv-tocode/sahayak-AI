import jwt from 'jsonwebtoken';

export function resolveWorkspaceUser(req, _res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const secret = process.env.JWT_SECRET || 'retailmind-demo-secret-key';

  if (token) {
    try {
      const decoded = jwt.verify(token, secret);
      req.user = {
        id: String(decoded.id || decoded.email),
        email: decoded.email || '',
        storeName: decoded.storeName || 'Retail Partner',
        isAuthenticated: true,
      };
      return next();
    } catch {
      // Invalid/expired token falls through to workspace scoping or 401 on strict routes
    }
  }

  const workspaceHeader = String(req.headers['x-retailer-id'] || '').trim();
  req.user = {
    id: workspaceHeader || 'demo-retailer-01',
    email: '',
    storeName: 'Demo Workspace',
    isAuthenticated: false,
  };
  return next();
}

export function requireAuth(req, res, next) {
  if (!req.user?.isAuthenticated) {
    return res.status(401).json({ error: 'Authentication required to access private retailer data.' });
  }
  return next();
}
