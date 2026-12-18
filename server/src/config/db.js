import mongoose from 'mongoose';

let mongoConnected = false;

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    console.log('[RetailMind DB] MONGODB_URI not set — running in in-memory Demo Mode.');
    mongoConnected = false;
    return false;
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    mongoConnected = true;
    console.log('[RetailMind DB] Connected to MongoDB.');
    return true;
  } catch (err) {
    console.warn('[RetailMind DB] MongoDB connection failed, falling back to Demo Mode:', err.message);
    mongoConnected = false;
    return false;
  }
}

export function isMongoConnected() {
  return mongoConnected && mongoose.connection.readyState === 1;
}
