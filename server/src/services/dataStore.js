import crypto from 'crypto';
import { ensureDatabaseReady, isMongoConnected, isValidObjectId } from '../config/db.js';
import { User, Retailer, Dataset, SalesRecord, ChatHistory } from '../models/index.js';

// Isolated in-memory stores used ONLY when MONGODB_URI is not configured (Demo / Test mode)
const memory = {
  users: new Map(), // email -> userDoc
  usersById: new Map(), // id -> userDoc
  retailers: new Map(), // retailerId -> retailerDoc
  datasets: new Map(), // datasetId -> datasetDoc
  salesRecords: new Map(), // datasetId -> salesRecord[]
  chatHistories: new Map(), // conversationId -> chatDoc
  revokedTokens: new Map(), // tokenHash -> expTimestamp
};

const INSERT_BATCH_SIZE = 1000;

export function generateId(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex');
}

export function revokeToken(token, expMs = Date.now() + 7 * 24 * 3600 * 1000) {
  if (!token) return;
  memory.revokedTokens.set(hashToken(token), expMs);
  // Prune expired entries occasionally
  if (memory.revokedTokens.size > 5000) {
    const now = Date.now();
    for (const [k, exp] of memory.revokedTokens.entries()) {
      if (exp < now) memory.revokedTokens.delete(k);
    }
  }
}

export function isTokenRevoked(token) {
  if (!token) return false;
  const h = hashToken(token);
  const exp = memory.revokedTokens.get(h);
  if (!exp) return false;
  if (exp < Date.now()) {
    memory.revokedTokens.delete(h);
    return false;
  }
  return true;
}

function toPublicUser(doc) {
  if (!doc) return null;
  const raw = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    id: String(raw._id || raw.id),
    name: raw.name,
    fullName: raw.name,
    email: raw.email,
    storeName: raw.storeName,
    role: raw.role || 'retailer_admin',
    activeRetailerId: raw.activeRetailerId || '',
    createdAt: raw.createdAt,
    lastLoginAt: raw.lastLoginAt || null,
  };
}

function normalizeRetailerOutput(doc) {
  if (!doc) return null;
  const raw = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    id: raw.retailerId || String(raw._id || raw.id),
    retailerId: raw.retailerId || String(raw._id || raw.id),
    shopName: raw.shopName,
    ownerId: String(raw.ownerId),
    authorizedUsers: Array.isArray(raw.authorizedUsers) ? raw.authorizedUsers : [],
    shopInfo: raw.shopInfo || {},
    isActive: raw.isActive !== false,
    registrationDate: raw.registrationDate || raw.createdAt || new Date().toISOString(),
    createdAt: raw.createdAt || raw.registrationDate || new Date().toISOString(),
    updatedAt: raw.updatedAt || raw.createdAt || new Date().toISOString(),
  };
}

function normalizeDatasetOutput(doc, { includeRecords = false, records = null } = {}) {
  if (!doc) return null;
  const raw = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const id = raw.datasetId || String(raw._id || raw.id);
  const out = {
    _id: id,
    id,
    datasetId: id,
    userId: String(raw.userId),
    retailerId: String(raw.retailerId),
    originalFilename: raw.originalFilename || raw.fileName,
    fileName: raw.fileName || raw.originalFilename,
    fileHash: raw.fileHash || '',
    mimeType: raw.mimeType || '',
    fileSize: raw.fileSize || 0,
    sheetName: raw.sheetName || 'Sheet1',
    storeName: raw.storeName,
    uploadDate: raw.uploadDate || raw.createdAt || new Date().toISOString(),
    status: raw.status || 'ready',
    rowCount: raw.rowCount || 0,
    duplicatesRemoved: raw.duplicatesRemoved || 0,
    emptyCellsHandled: raw.emptyCellsHandled || 0,
    invalidRowCount: raw.invalidRowCount || 0,
    invalidRows: raw.invalidRows || [],
    headers: raw.headers || [],
    columnMapping: raw.columnMapping || {},
    previewRows: raw.previewRows || [],
    recognizedColumns: raw.recognizedColumns || [],
    missingColumns: raw.missingColumns || [],
    missingOptionalColumns: raw.missingOptionalColumns || [],
    warnings: raw.warnings || [],
    hasPurchasePriceData: Boolean(raw.hasPurchasePriceData),
    hasStockData: Boolean(raw.hasStockData),
    hasDateData: Boolean(raw.hasDateData),
    hasOrderIdData: Boolean(raw.hasOrderIdData),
    dateRange: raw.dateRange || { min: '', max: '' },
    createdAt: raw.createdAt || raw.uploadDate || new Date().toISOString(),
    updatedAt: raw.updatedAt || raw.createdAt || new Date().toISOString(),
  };
  if (includeRecords) {
    out.records = records ?? raw.records ?? [];
  }
  return out;
}

// ==========================================
// USERS
// ==========================================
export async function findUserByEmail(email) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized) return null;
  if (isMongoConnected()) {
    return User.findOne({ email: normalized });
  }
  ensureDatabaseReady();
  return memory.users.get(normalized) || null;
}

export async function findUserById(userId) {
  if (!userId) return null;
  if (isMongoConnected()) {
    if (!isValidObjectId(userId)) return null;
    return User.findById(userId);
  }
  ensureDatabaseReady();
  return memory.usersById.get(String(userId)) || null;
}

export async function createUser({ name, email, storeName, passwordHash, role = 'retailer_admin', activeRetailerId = '' }) {
  const normalizedEmail = String(email).trim().toLowerCase();
  if (isMongoConnected()) {
    const created = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      storeName: String(storeName).trim(),
      passwordHash,
      role,
      activeRetailerId,
    });
    return toPublicUser(created);
  }
  ensureDatabaseReady();

  const now = new Date().toISOString();
  const id = generateId('usr');
  const userObj = {
    _id: id,
    id,
    name: String(name).trim(),
    email: normalizedEmail,
    storeName: String(storeName).trim(),
    passwordHash,
    role,
    activeRetailerId,
    tokenVersion: 0,
    lastLoginAt: now,
    createdAt: now,
    updatedAt: now,
  };
  memory.users.set(normalizedEmail, userObj);
  memory.usersById.set(id, userObj);
  return toPublicUser(userObj);
}

export async function updateUser(userId, updates = {}) {
  const safeUpdates = {};
  if (typeof updates.name === 'string' && updates.name.trim()) safeUpdates.name = updates.name.trim();
  if (typeof updates.storeName === 'string' && updates.storeName.trim()) {
    safeUpdates.storeName = updates.storeName.trim();
  }
  if (typeof updates.activeRetailerId === 'string') {
    safeUpdates.activeRetailerId = updates.activeRetailerId.trim();
  }
  if (updates.lastLoginAt) safeUpdates.lastLoginAt = updates.lastLoginAt;
  if (typeof updates.tokenVersion === 'number') safeUpdates.tokenVersion = updates.tokenVersion;

  if (isMongoConnected()) {
    if (!isValidObjectId(userId)) return null;
    const updated = await User.findByIdAndUpdate(userId, { $set: safeUpdates }, { new: true });
    return toPublicUser(updated);
  }

  const existing = memory.usersById.get(String(userId));
  if (!existing) return null;
  Object.assign(existing, safeUpdates, { updatedAt: new Date().toISOString() });
  return toPublicUser(existing);
}

export { toPublicUser };

// ==========================================
// RETAILERS
// ==========================================
export async function createRetailer({ ownerId, shopName, shopInfo = {}, retailerId = null }) {
  const rid = retailerId || generateId('ret');
  const docData = {
    retailerId: rid,
    shopName: String(shopName).trim(),
    ownerId: String(ownerId),
    authorizedUsers: [{ userId: String(ownerId), role: 'owner', addedAt: new Date() }],
    shopInfo: {
      address: String(shopInfo.address || '').trim(),
      city: String(shopInfo.city || '').trim(),
      state: String(shopInfo.state || '').trim(),
      country: String(shopInfo.country || '').trim(),
      phone: String(shopInfo.phone || '').trim(),
      category: String(shopInfo.category || 'General Retail').trim(),
      currency: String(shopInfo.currency || 'USD').trim().toUpperCase(),
      description: String(shopInfo.description || '').trim(),
    },
    isActive: true,
    registrationDate: new Date(),
  };

  if (isMongoConnected()) {
    const created = await Retailer.create(docData);
    return normalizeRetailerOutput(created);
  }
  ensureDatabaseReady();

  const now = new Date().toISOString();
  const memDoc = {
    _id: rid,
    ...docData,
    registrationDate: now,
    createdAt: now,
    updatedAt: now,
  };
  memory.retailers.set(rid, memDoc);
  return normalizeRetailerOutput(memDoc);
}

export async function getAuthorizedRetailersForUser(userId) {
  const uid = String(userId || '');
  if (!uid) return [];
  if (isMongoConnected()) {
    const docs = await Retailer.find({
      isActive: true,
      $or: [{ ownerId: uid }, { 'authorizedUsers.userId': uid }],
    })
      .sort({ createdAt: 1 })
      .lean();
    return docs.map(normalizeRetailerOutput);
  }

  return Array.from(memory.retailers.values())
    .filter(
      (r) =>
        r.isActive !== false &&
        (r.ownerId === uid || (r.authorizedUsers || []).some((m) => m.userId === uid))
    )
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
    .map(normalizeRetailerOutput);
}

export async function findRetailerById(retailerId) {
  if (!retailerId) return null;
  if (isMongoConnected()) {
    const doc = await Retailer.findOne({ retailerId: String(retailerId), isActive: true }).lean();
    return normalizeRetailerOutput(doc);
  }
  const found = memory.retailers.get(String(retailerId));
  return found && found.isActive !== false ? normalizeRetailerOutput(found) : null;
}

export async function userCanAccessRetailer(userId, retailerId, { requireOwner = false } = {}) {
  const retailer = await findRetailerById(retailerId);
  if (!retailer) return { allowed: false, retailer: null, memberRole: null };
  const uid = String(userId || '');
  if (retailer.ownerId === uid) {
    return { allowed: true, retailer, memberRole: 'owner' };
  }
  if (requireOwner) {
    return { allowed: false, retailer, memberRole: null };
  }
  const member = (retailer.authorizedUsers || []).find((m) => String(m.userId) === uid);
  if (member) {
    return { allowed: true, retailer, memberRole: member.role };
  }
  return { allowed: false, retailer, memberRole: null };
}

export async function updateRetailer(retailerId, updates = {}) {
  const safeSet = {};
  if (typeof updates.shopName === 'string' && updates.shopName.trim()) {
    safeSet.shopName = updates.shopName.trim();
  }
  if (updates.shopInfo && typeof updates.shopInfo === 'object') {
    const fields = ['address', 'city', 'state', 'country', 'phone', 'category', 'currency', 'description'];
    for (const f of fields) {
      if (updates.shopInfo[f] !== undefined) {
        safeSet[`shopInfo.${f}`] = String(updates.shopInfo[f] || '').trim();
      }
    }
  }

  if (isMongoConnected()) {
    const updated = await Retailer.findOneAndUpdate(
      { retailerId: String(retailerId), isActive: true },
      { $set: safeSet },
      { new: true }
    ).lean();
    return normalizeRetailerOutput(updated);
  }

  const existing = memory.retailers.get(String(retailerId));
  if (!existing || existing.isActive === false) return null;
  if (safeSet.shopName) existing.shopName = safeSet.shopName;
  if (updates.shopInfo && typeof updates.shopInfo === 'object') {
    existing.shopInfo = { ...(existing.shopInfo || {}) };
    for (const [k, v] of Object.entries(safeSet)) {
      if (k.startsWith('shopInfo.')) {
        existing.shopInfo[k.slice(9)] = v;
      }
    }
  }
  existing.updatedAt = new Date().toISOString();
  return normalizeRetailerOutput(existing);
}

export async function deleteRetailer(retailerId) {
  const rid = String(retailerId);
  if (isMongoConnected()) {
    await Promise.all([
      Retailer.findOneAndDelete({ retailerId: rid }),
      Dataset.deleteMany({ retailerId: rid }),
      SalesRecord.deleteMany({ retailerId: rid }),
      ChatHistory.deleteMany({ retailerId: rid }),
    ]);
    return true;
  }

  memory.retailers.delete(rid);
  for (const [dsId, ds] of memory.datasets.entries()) {
    if (ds.retailerId === rid) {
      memory.datasets.delete(dsId);
      memory.salesRecords.delete(dsId);
    }
  }
  for (const [cid, ch] of memory.chatHistories.entries()) {
    if (ch.retailerId === rid) memory.chatHistories.delete(cid);
  }
  return true;
}

// ==========================================
// DATASETS & SALES RECORDS
// ==========================================
function formatSalesRecordForStorage(r, { retailerId, userId, datasetId }) {
  const dateStr = String(r.date || '').trim();
  const txDate = dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? new Date(`${dateStr}T00:00:00.000Z`) : null;
  return {
    retailerId: String(retailerId),
    userId: String(userId),
    datasetId: String(datasetId),
    store: String(r.store || 'Default Store').trim(),
    productId: String(r.sku || r.productId || '').trim(),
    sku: String(r.sku || r.productId || '').trim(),
    productName: String(r.item || r.productName || '').trim(),
    item: String(r.item || r.productName || '').trim(),
    normalizedKey: String(r.normalizedKey || r.item || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim(),
    unitSize: String(r.unitSize || '').trim(),
    category: String(r.category || 'General Retail').trim(),
    purchasePrice: r.purchasePrice ?? null,
    hasPurchasePrice: Boolean(r.hasPurchasePrice),
    sellingPrice: Number(r.sellingPrice || 0),
    quantitySold: Number(r.sold ?? r.quantitySold ?? 0),
    sold: Number(r.sold ?? r.quantitySold ?? 0),
    remainingStock: r.stock ?? r.remainingStock ?? null,
    stock: r.stock ?? r.remainingStock ?? null,
    unsold: r.unsold ?? null,
    hasStock: Boolean(r.hasStock),
    orderId: String(r.orderId || '').trim(),
    date: dateStr,
    transactionDate: txDate && !Number.isNaN(txDate.getTime()) ? txDate : null,
    revenue: Number(r.revenue || 0),
    purchaseCost: r.purchaseCost ?? null,
    profit: r.profit ?? null,
    hasCostData: Boolean(r.hasCostData),
    sourceFile: String(r.sourceFile || ''),
    sheetName: String(r.sheetName || ''),
  };
}

export async function findDatasetByHash(retailerId, fileHash) {
  if (!fileHash) return null;
  if (isMongoConnected()) {
    const doc = await Dataset.findOne({ retailerId: String(retailerId), fileHash })
      .select('-rawRows')
      .lean();
    return normalizeDatasetOutput(doc);
  }
  const match = Array.from(memory.datasets.values()).find(
    (d) => d.retailerId === String(retailerId) && d.fileHash === fileHash
  );
  return normalizeDatasetOutput(match);
}

export async function createDatasetWithRecords({
  userId,
  retailerId,
  parsed,
  fileSize = 0,
  mimeType = '',
  fileHash = '',
  records = [],
}) {
  const datasetId = generateId('ds');
  const status = parsed.invalidRowCount > 0 || (parsed.warnings || []).some((w) => w.includes('withheld'))
    ? 'warning'
    : 'ready';

  const datasetMeta = {
    datasetId,
    userId: String(userId),
    retailerId: String(retailerId),
    originalFilename: parsed.fileName,
    fileName: parsed.fileName,
    fileHash,
    mimeType,
    fileSize,
    sheetName: parsed.sheetName || 'Sheet1',
    storeName: parsed.storeName,
    uploadDate: new Date(),
    status,
    rowCount: records.length,
    duplicatesRemoved: parsed.duplicatesRemoved || 0,
    emptyCellsHandled: parsed.emptyCellsHandled || 0,
    invalidRowCount: parsed.invalidRowCount || 0,
    invalidRows: (parsed.invalidRows || []).slice(0, 100),
    headers: parsed.headers || [],
    columnMapping: parsed.columnMapping || {},
    previewRows: parsed.previewRows || [],
    rawRows: (parsed.rawRows || []).slice(0, 5000),
    recognizedColumns: parsed.recognizedColumns || [],
    missingColumns: parsed.missingColumns || [],
    missingOptionalColumns: parsed.missingOptionalColumns || [],
    warnings: parsed.warnings || [],
    hasPurchasePriceData: Boolean(parsed.hasPurchasePriceData),
    hasStockData: Boolean(parsed.hasStockData),
    hasDateData: Boolean(parsed.hasDateData),
    hasOrderIdData: Boolean(parsed.hasOrderIdData),
    dateRange: parsed.dateRange || { min: '', max: '' },
  };

  const formattedRecords = records.map((r) =>
    formatSalesRecordForStorage(r, { retailerId, userId, datasetId })
  );

  if (isMongoConnected()) {
    const createdDoc = await Dataset.create(datasetMeta);
    try {
      for (let i = 0; i < formattedRecords.length; i += INSERT_BATCH_SIZE) {
        await SalesRecord.insertMany(formattedRecords.slice(i, i + INSERT_BATCH_SIZE), {
          ordered: false,
        });
      }
    } catch (err) {
      // Roll back metadata if record insert fails
      await Dataset.findOneAndDelete({ datasetId }).catch(() => {});
      await SalesRecord.deleteMany({ datasetId }).catch(() => {});
      throw err;
    }
    return normalizeDatasetOutput(createdDoc, { includeRecords: true, records: formattedRecords });
  }
  ensureDatabaseReady();

  const now = new Date().toISOString();
  const memDoc = { _id: datasetId, ...datasetMeta, uploadDate: now, createdAt: now, updatedAt: now };
  memory.datasets.set(datasetId, memDoc);
  memory.salesRecords.set(datasetId, formattedRecords);
  return normalizeDatasetOutput(memDoc, { includeRecords: true, records: formattedRecords });
}

export async function listDatasets({ retailerIds = [], userId = null, includeRecords = false }) {
  const rids = retailerIds.map(String).filter(Boolean);
  if (rids.length === 0 && !userId) return [];

  if (isMongoConnected()) {
    const filter = rids.length > 0 ? { retailerId: { $in: rids } } : { userId: String(userId) };
    const docs = await Dataset.find(filter).select('-rawRows').sort({ createdAt: -1 }).lean();
    if (!includeRecords) {
      return docs.map((d) => normalizeDatasetOutput(d));
    }
    const ids = docs.map((d) => d.datasetId);
    const allRecs = await SalesRecord.find({ datasetId: { $in: ids } }).lean();
    const recMap = new Map();
    for (const r of allRecs) {
      if (!recMap.has(r.datasetId)) recMap.set(r.datasetId, []);
      recMap.get(r.datasetId).push(r);
    }
    return docs.map((d) =>
      normalizeDatasetOutput(d, { includeRecords: true, records: recMap.get(d.datasetId) || [] })
    );
  }

  const docs = Array.from(memory.datasets.values())
    .filter((d) => (rids.length > 0 ? rids.includes(d.retailerId) : d.userId === String(userId)))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

  return docs.map((d) =>
    normalizeDatasetOutput(d, {
      includeRecords,
      records: includeRecords ? memory.salesRecords.get(d.datasetId) || [] : null,
    })
  );
}

export async function getDatasetById(datasetId, { includeRawRows = false, includeRecords = true } = {}) {
  const id = String(datasetId || '');
  if (!id) return null;

  if (isMongoConnected()) {
    const query = Dataset.findOne({ datasetId: id });
    if (!includeRawRows) query.select('-rawRows');
    const doc = await query.lean();
    if (!doc) return null;
    const records = includeRecords ? await SalesRecord.find({ datasetId: id }).lean() : null;
    const out = normalizeDatasetOutput(doc, { includeRecords, records });
    if (includeRawRows) out.rawRows = doc.rawRows || [];
    return out;
  }

  const doc = memory.datasets.get(id);
  if (!doc) return null;
  const out = normalizeDatasetOutput(doc, {
    includeRecords,
    records: includeRecords ? memory.salesRecords.get(id) || [] : null,
  });
  if (includeRawRows) out.rawRows = doc.rawRows || [];
  return out;
}

export async function updateDatasetAfterRemap(datasetId, reparsed) {
  const id = String(datasetId);
  const existing = await getDatasetById(id, { includeRawRows: true, includeRecords: false });
  if (!existing) return null;

  const formattedRecords = reparsed.records.map((r) =>
    formatSalesRecordForStorage(r, {
      retailerId: existing.retailerId,
      userId: existing.userId,
      datasetId: id,
    })
  );

  const status = reparsed.invalidRowCount > 0 || (reparsed.warnings || []).some((w) => w.includes('withheld'))
    ? 'warning'
    : 'ready';

  const updates = {
    storeName: reparsed.storeName,
    status,
    columnMapping: reparsed.columnMapping,
    recognizedColumns: reparsed.recognizedColumns,
    missingColumns: reparsed.missingColumns,
    missingOptionalColumns: reparsed.missingOptionalColumns,
    duplicatesRemoved: reparsed.duplicatesRemoved,
    emptyCellsHandled: reparsed.emptyCellsHandled,
    invalidRowCount: reparsed.invalidRowCount || 0,
    invalidRows: (reparsed.invalidRows || []).slice(0, 100),
    warnings: reparsed.warnings,
    hasPurchasePriceData: reparsed.hasPurchasePriceData,
    hasStockData: reparsed.hasStockData,
    hasDateData: reparsed.hasDateData,
    hasOrderIdData: reparsed.hasOrderIdData,
    dateRange: reparsed.dateRange,
    rowCount: formattedRecords.length,
  };

  if (isMongoConnected()) {
    const updatedDoc = await Dataset.findOneAndUpdate(
      { datasetId: id },
      { $set: updates },
      { new: true }
    )
      .select('-rawRows')
      .lean();
    await SalesRecord.deleteMany({ datasetId: id });
    for (let i = 0; i < formattedRecords.length; i += INSERT_BATCH_SIZE) {
      await SalesRecord.insertMany(formattedRecords.slice(i, i + INSERT_BATCH_SIZE), {
        ordered: false,
      });
    }
    return normalizeDatasetOutput(updatedDoc, { includeRecords: true, records: formattedRecords });
  }

  const memDoc = memory.datasets.get(id);
  Object.assign(memDoc, updates, { updatedAt: new Date().toISOString() });
  memory.salesRecords.set(id, formattedRecords);
  return normalizeDatasetOutput(memDoc, { includeRecords: true, records: formattedRecords });
}

export async function deleteDatasetById(datasetId) {
  const id = String(datasetId);
  if (isMongoConnected()) {
    const deleted = await Dataset.findOneAndDelete({ datasetId: id });
    await SalesRecord.deleteMany({ datasetId: id });
    return Boolean(deleted);
  }
  const existed = memory.datasets.delete(id);
  memory.salesRecords.delete(id);
  return existed;
}

export async function getSalesRecords({
  retailerIds = [],
  datasetId = null,
  category = null,
  startDate = '',
  endDate = '',
  limit = 0,
  skip = 0,
}) {
  const rids = retailerIds.map(String).filter(Boolean);
  if (rids.length === 0 && !datasetId) return [];

  if (isMongoConnected()) {
    const filter = {};
    if (rids.length > 0) filter.retailerId = rids.length === 1 ? rids[0] : { $in: rids };
    if (datasetId && datasetId !== 'ALL') filter.datasetId = String(datasetId);
    if (category && category !== 'ALL') filter.category = String(category);
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = String(startDate);
      if (endDate) filter.date.$lte = String(endDate);
    }
    const q = SalesRecord.find(filter).sort({ date: -1 });
    if (skip > 0) q.skip(skip);
    if (limit > 0) q.limit(limit);
    return q.lean();
  }

  let list = [];
  for (const [dsId, recs] of memory.salesRecords.entries()) {
    if (datasetId && datasetId !== 'ALL' && dsId !== String(datasetId)) continue;
    for (const r of recs) {
      if (rids.length > 0 && !rids.includes(r.retailerId)) continue;
      if (category && category !== 'ALL' && r.category !== category) continue;
      if (startDate && r.date && r.date < startDate) continue;
      if (endDate && r.date && r.date > endDate) continue;
      list.push(r);
    }
  }
  list.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  if (skip > 0 || limit > 0) {
    const end = limit > 0 ? skip + limit : undefined;
    list = list.slice(skip, end);
  }
  return list;
}

export async function countSalesRecords({ retailerIds = [], datasetId = null }) {
  const rids = retailerIds.map(String).filter(Boolean);
  if (isMongoConnected()) {
    const filter = {};
    if (rids.length > 0) filter.retailerId = rids.length === 1 ? rids[0] : { $in: rids };
    if (datasetId && datasetId !== 'ALL') filter.datasetId = String(datasetId);
    return SalesRecord.countDocuments(filter);
  }
  const all = await getSalesRecords({ retailerIds: rids, datasetId });
  return all.length;
}

// ==========================================
// CHAT HISTORY
// ==========================================
export async function appendChatExchange({
  userId,
  retailerId,
  datasetId = 'ALL',
  conversationId = null,
  question,
  answer,
  provider = '',
  fallbackUsed = false,
  highlights = [],
}) {
  const cid = conversationId || generateId('chat');
  const userMessage = {
    role: 'user',
    content: String(question),
    provider: '',
    fallbackUsed: false,
    highlights: [],
    timestamp: new Date(),
  };
  const assistantMessage = {
    role: 'assistant',
    content: String(answer),
    provider,
    fallbackUsed: Boolean(fallbackUsed),
    highlights: Array.isArray(highlights) ? highlights : [],
    timestamp: new Date(),
  };

  if (isMongoConnected()) {
    const existing = await ChatHistory.findOne({ conversationId: cid });
    if (existing) {
      if (existing.userId !== String(userId) || existing.retailerId !== String(retailerId)) {
        throw new Error('Unauthorized access to conversation history.');
      }
      existing.messages.push(userMessage, assistantMessage);
      existing.datasetId = datasetId;
      await existing.save();
      return existing.toJSON();
    }
    const created = await ChatHistory.create({
      userId: String(userId),
      retailerId: String(retailerId),
      datasetId: String(datasetId || 'ALL'),
      conversationId: cid,
      title: String(question).slice(0, 60) + (String(question).length > 60 ? '…' : ''),
      messages: [userMessage, assistantMessage],
    });
    return created.toJSON();
  }
  ensureDatabaseReady();

  const existing = memory.chatHistories.get(cid);
  if (existing) {
    if (existing.userId !== String(userId) || existing.retailerId !== String(retailerId)) {
      throw new Error('Unauthorized access to conversation history.');
    }
    existing.messages.push(
      { ...userMessage, timestamp: userMessage.timestamp.toISOString() },
      { ...assistantMessage, timestamp: assistantMessage.timestamp.toISOString() }
    );
    existing.updatedAt = new Date().toISOString();
    return existing;
  }

  const now = new Date().toISOString();
  const created = {
    id: cid,
    conversationId: cid,
    userId: String(userId),
    retailerId: String(retailerId),
    datasetId: String(datasetId || 'ALL'),
    title: String(question).slice(0, 60) + (String(question).length > 60 ? '…' : ''),
    messages: [
      { ...userMessage, timestamp: now },
      { ...assistantMessage, timestamp: now },
    ],
    createdAt: now,
    updatedAt: now,
  };
  memory.chatHistories.set(cid, created);
  return created;
}

export async function listChatHistories({ userId, retailerId = null, limit = 30 }) {
  if (isMongoConnected()) {
    const filter = { userId: String(userId) };
    if (retailerId) filter.retailerId = String(retailerId);
    return ChatHistory.find(filter)
      .sort({ updatedAt: -1 })
      .limit(limit)
      .lean();
  }
  return Array.from(memory.chatHistories.values())
    .filter(
      (c) => c.userId === String(userId) && (!retailerId || c.retailerId === String(retailerId))
    )
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    .slice(0, limit);
}

export async function getChatHistoryById(conversationId, userId) {
  if (isMongoConnected()) {
    const doc = await ChatHistory.findOne({ conversationId: String(conversationId), userId: String(userId) }).lean();
    return doc;
  }
  const doc = memory.chatHistories.get(String(conversationId));
  if (!doc || doc.userId !== String(userId)) return null;
  return doc;
}

export async function deleteChatHistoryById(conversationId, userId) {
  if (isMongoConnected()) {
    const deleted = await ChatHistory.findOneAndDelete({
      conversationId: String(conversationId),
      userId: String(userId),
    });
    return Boolean(deleted);
  }
  const doc = memory.chatHistories.get(String(conversationId));
  if (!doc || doc.userId !== String(userId)) return false;
  memory.chatHistories.delete(String(conversationId));
  return true;
}

export function resetInMemoryStoreForTests() {
  memory.users.clear();
  memory.usersById.clear();
  memory.retailers.clear();
  memory.datasets.clear();
  memory.salesRecords.clear();
  memory.chatHistories.clear();
  memory.revokedTokens.clear();
}
