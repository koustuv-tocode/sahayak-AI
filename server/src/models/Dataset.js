import mongoose from 'mongoose';

const invalidRowSchema = new mongoose.Schema(
  {
    rowNumber: { type: Number, required: true },
    reason: { type: String, required: true },
    rawValues: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { _id: false }
);

const datasetSchema = new mongoose.Schema(
  {
    datasetId: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    retailerId: { type: String, required: true, index: true },
    originalFilename: { type: String, required: true, trim: true },
    fileName: { type: String, required: true, trim: true },
    fileHash: { type: String, default: '', index: true },
    mimeType: { type: String, default: '' },
    fileSize: { type: Number, default: 0 },
    sheetName: { type: String, default: 'Sheet1' },
    storeName: { type: String, required: true, trim: true },
    uploadDate: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ['pending', 'processing', 'ready', 'warning', 'error'],
      default: 'ready',
      index: true,
    },
    rowCount: { type: Number, default: 0 },
    duplicatesRemoved: { type: Number, default: 0 },
    emptyCellsHandled: { type: Number, default: 0 },
    invalidRowCount: { type: Number, default: 0 },
    invalidRows: { type: [invalidRowSchema], default: [] },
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
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id?.toString?.() || ret.datasetId;
        delete ret.__v;
        return ret;
      },
    },
  }
);

datasetSchema.index({ retailerId: 1, createdAt: -1 });
datasetSchema.index({ userId: 1, retailerId: 1, fileHash: 1 });

export const Dataset = mongoose.models.Dataset || mongoose.model('Dataset', datasetSchema);
