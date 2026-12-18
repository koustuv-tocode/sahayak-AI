import mongoose from 'mongoose';

const retailRecordSchema = new mongoose.Schema(
  {
    store: { type: String, required: true, trim: true },
    date: { type: String, default: '' },
    orderId: { type: String, default: '' },
    sku: { type: String, default: '' },
    item: { type: String, required: true, trim: true },
    category: { type: String, default: 'General Retail' },
    sellingPrice: { type: Number, default: 0 },
    purchasePrice: { type: Number, default: null },
    hasPurchasePrice: { type: Boolean, default: false },
    sold: { type: Number, default: 0 },
    unsold: { type: Number, default: null },
    stock: { type: Number, default: null },
    hasStock: { type: Boolean, default: false },
    revenue: { type: Number, default: 0 },
    purchaseCost: { type: Number, default: null },
    profit: { type: Number, default: null },
    hasCostData: { type: Boolean, default: false },
  },
  { _id: false }
);

const retailDatasetSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    fileName: { type: String, required: true },
    fileSize: { type: Number, default: 0 },
    sheetName: { type: String, default: 'Sheet1' },
    storeName: { type: String, required: true },
    rowCount: { type: Number, default: 0 },
    duplicatesRemoved: { type: Number, default: 0 },
    emptyCellsHandled: { type: Number, default: 0 },
    headers: [{ type: String }],
    columnMapping: { type: mongoose.Schema.Types.Mixed, default: {} },
    previewRows: { type: mongoose.Schema.Types.Mixed, default: [] },
    rawRows: { type: mongoose.Schema.Types.Mixed, default: [] },
    recognizedColumns: [{ type: String }],
    missingColumns: [{ type: String }],
    missingOptionalColumns: [{ type: String }],
    warnings: [{ type: String }],
    hasPurchasePriceData: { type: Boolean, default: false },
    hasStockData: { type: Boolean, default: false },
    hasDateData: { type: Boolean, default: false },
    hasOrderIdData: { type: Boolean, default: false },
    dateRange: {
      min: { type: String, default: '' },
      max: { type: String, default: '' },
    },
    records: [retailRecordSchema],
  },
  { timestamps: true }
);

export const RetailDataset =
  mongoose.models.RetailDataset || mongoose.model('RetailDataset', retailDatasetSchema);
