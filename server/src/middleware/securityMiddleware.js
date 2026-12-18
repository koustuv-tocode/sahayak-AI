import { rateLimit } from 'express-rate-limit';

/**
 * Recursively strips keys beginning with `$` or containing `.` to protect
 * against NoSQL operator injection (e.g. `{ "$ne": "" }` in JSON payloads/queries).
 */
function sanitizeObject(value) {
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      value[i] = sanitizeObject(value[i]);
    }
    return value;
  }
  if (value && typeof value === 'object' && !(value instanceof Date) && !Buffer.isBuffer(value)) {
    for (const key of Object.keys(value)) {
      if (key.startsWith('$') || key.includes('.') || key === '__proto__' || key === 'constructor' || key === 'prototype') {
        delete value[key];
        continue;
      }
      value[key] = sanitizeObject(value[key]);
    }
  }
  return value;
}

export function noSqlSanitizer(req, _res, next) {
  if (req.body && typeof req.body === 'object') sanitizeObject(req.body);
  if (req.query && typeof req.query === 'object') sanitizeObject(req.query);
  if (req.params && typeof req.params === 'object') sanitizeObject(req.params);
  next();
}

export function buildCorsOptions() {
  const rawOrigins = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
  const allowList = rawOrigins
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);

  return {
    origin(origin, callback) {
      // Allow same-origin / server-to-server / curl / test clients without Origin header
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/$/, '');
      if (allowList.includes('*') || allowList.includes(normalized)) {
        return callback(null, true);
      }
      // In local dev allow localhost / 127.0.0.1 variants on Vite ports
      if (
        process.env.NODE_ENV !== 'production' &&
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(normalized)
      ) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} is not permitted by CORS policy.`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Retailer-Id'],
  };
}

export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MAX || 400),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests from this IP. Please try again shortly.' },
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.AUTH_RATE_LIMIT_MAX || 30),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please wait a few minutes and try again.' },
});

export const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: Number(process.env.AI_RATE_LIMIT_MAX || 30),
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'AI request rate limit reached. Please wait a moment before sending another question.' },
});

export function errorHandler(err, _req, res, _next) {
  if (!err) return res.status(500).json({ error: 'Internal server error.' });

  // Multer upload limit or validation error
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      error: 'Uploaded file exceeds the maximum allowed size limit (15 MB).',
    });
  }
  if (err.name === 'MulterError') {
    return res.status(400).json({ error: `File upload error: ${err.message}` });
  }

  // CORS rejection
  if (err.message?.includes('CORS policy')) {
    return res.status(403).json({ error: 'Cross-origin request denied.' });
  }

  // Mongoose validation / cast errors
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors || {}).map((e) => e.message);
    return res.status(400).json({ error: 'Validation failed.', details });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid resource identifier format.' });
  }
  if (err.code === 11000) {
    return res.status(409).json({ error: 'A record with this unique value already exists.' });
  }

  // Safe JSON syntax error
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON request body.' });
  }

  const status = Number(err.status || err.statusCode) || 500;
  const isProd = process.env.NODE_ENV === 'production';
  const safeMessage =
    status < 500
      ? err.message
      : isProd
      ? 'An unexpected server error occurred.'
      : err.message || 'Internal server error.';

  return res.status(status).json({ error: safeMessage });
}

export function notFoundHandler(_req, res) {
  return res.status(404).json({ error: 'API endpoint not found.' });
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) in exported string cells.
 */
export function sanitizeSpreadsheetCell(value) {
  if (typeof value !== 'string') return value;
  if (/^[=+\-@\t\r]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

export function sanitizeRowForExport(row) {
  if (!row || typeof row !== 'object') return row;
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    out[k] = sanitizeSpreadsheetCell(v);
  }
  return out;
}
