import mongoose from 'mongoose';

let mongoConnected = false;
let lastConnectionError = null;
let listenersAttached = false;

function attachConnectionListeners() {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on('connected', () => {
    mongoConnected = true;
    lastConnectionError = null;
    console.log('[RetailMind DB] Mongoose connected to MongoDB.');
  });

  mongoose.connection.on('disconnected', () => {
    mongoConnected = false;
    console.warn('[RetailMind DB] Mongoose disconnected from MongoDB.');
  });

  mongoose.connection.on('error', (err) => {
    mongoConnected = false;
    lastConnectionError = err?.message || 'Unknown MongoDB error';
    console.error('[RetailMind DB] MongoDB connection error:', lastConnectionError);
  });
}

export function isDemoModeEnabled() {
  return String(process.env.DEMO_MODE ?? 'true').toLowerCase() === 'true';
}

export function ensureDatabaseReady() {
  if (!isMongoConnected() && !isDemoModeEnabled()) {
    const err = new Error(
      'Database unavailable: MongoDB is disconnected and DEMO_MODE=false forbids in-memory fallback.'
    );
    err.status = 503;
    err.code = 'DATABASE_UNAVAILABLE';
    throw err;
  }
}

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI?.trim();
  const demoModeEnv = isDemoModeEnabled();

  if (!uri) {
    mongoConnected = false;
    lastConnectionError = 'MONGODB_URI not configured';
    if (!demoModeEnv) {
      throw new Error(
        'MONGODB_URI is required when DEMO_MODE=false. Refusing to fall back to in-memory storage.'
      );
    }
    console.log('[RetailMind DB] MONGODB_URI not set — running in Demo / In-Memory Mode.');
    return false;
  }

  attachConnectionListeners();

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: Number(process.env.MONGO_TIMEOUT_MS || 5000),
      maxPoolSize: 10,
      autoIndex: process.env.NODE_ENV !== 'production',
    });
    mongoConnected = true;
    lastConnectionError = null;
    console.log('[RetailMind DB] Connected to MongoDB successfully.');
    return true;
  } catch (err) {
    mongoConnected = false;
    lastConnectionError = err?.message || 'Connection failed';
    if (!demoModeEnv) {
      throw new Error(
        `MongoDB connection failed (${lastConnectionError}) and DEMO_MODE=false forbids falling back to in-memory storage.`
      );
    }
    console.warn(
      '[RetailMind DB] MongoDB connection failed:',
      lastConnectionError,
      '— falling back to Demo / In-Memory Mode.'
    );
    return false;
  }
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  mongoConnected = false;
}

export function isMongoConnected() {
  return mongoConnected && mongoose.connection.readyState === 1;
}

export function getDatabaseStatus() {
  const readyStates = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return {
    connected: isMongoConnected(),
    state: readyStates[mongoose.connection.readyState] || 'unknown',
    mode: isMongoConnected() ? 'mongodb' : isDemoModeEnabled() ? 'demo-memory' : 'unavailable',
    demoMode: isDemoModeEnabled(),
    configured: Boolean(process.env.MONGODB_URI?.trim()),
    lastError: isMongoConnected() ? null : lastConnectionError,
  };
}

export function isValidObjectId(value) {
  return typeof value === 'string' && mongoose.Types.ObjectId.isValid(value) && /^[a-f\d]{24}$/i.test(value);
}
