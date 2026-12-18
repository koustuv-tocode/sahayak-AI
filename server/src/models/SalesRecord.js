import mongoose from 'mongoose';

const salesRecordSchema = new mongoose.Schema(
  {
    retailerId: { type: String, required: true, index: true },
    userId: { type: String, required: true, index: true },
    datasetId: { type: String, required: true, index: true },
    store: { type: String, required: true, trim: true },
    productId: { type: String, default: '', trim: true, index: true },
    sku: { type: String, default: '', trim: true },
    productName: { type: String, required: true, trim: true, index: true },
    item: { type: String, required: true, trim: true },
    normalizedKey: { type: String, default: '', trim: true, index: true },
    unitSize: { type: String, default: '', trim: true },
    category: { type: String, default: 'General Retail', trim: true, index: true },
    purchasePrice: { type: Number, default: null },
    hasPurchasePrice: { type: Boolean, default: false },
    sellingPrice: { type: Number, required: true, default: 0, min: 0 },
    quantitySold: { type: Number, required: true, default: 0, min: 0 },
    sold: { type: Number, required: true, default: 0, min: 0 },
    remainingStock: { type: Number, default: null },
    stock: { type: Number, default: null },
    unsold: { type: Number, default: null },
    hasStock: { type: Boolean, default: false },
    orderId: { type: String, default: '', trim: true },
    date: { type: String, default: '', index: true },
    transactionDate: { type: Date, default: null },
    revenue: { type: Number, required: true, default: 0 },
    purchaseCost: { type: Number, default: null },
    profit: { type: Number, default: null },
    hasCostData: { type: Boolean, default: false },
    sourceFile: { type: String, default: '' },
    sheetName: { type: String, default: '' },
  },
  { timestamps: true }
);

salesRecordSchema.index({ retailerId: 1, datasetId: 1, date: -1 });
salesRecordSchema.index({ retailerId: 1, category: 1, date: -1 });
salesRecordSchema.index({ retailerId: 1, productName: 1 });
salesRecordSchema.index({ normalizedKey: 1, unitSize: 1 });

export const SalesRecord =
  mongoose.models.SalesRecord || mongoose.model('SalesRecord', salesRecordSchema);
