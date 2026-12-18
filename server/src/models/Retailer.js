import mongoose from 'mongoose';

const authorizedMemberSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, trim: true },
    role: {
      type: String,
      enum: ['owner', 'manager', 'viewer'],
      default: 'viewer',
    },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const retailerSchema = new mongoose.Schema(
  {
    retailerId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    shopName: { type: String, required: true, trim: true, maxlength: 160 },
    ownerId: { type: String, required: true, trim: true, index: true },
    authorizedUsers: { type: [authorizedMemberSchema], default: [] },
    shopInfo: {
      address: { type: String, default: '', trim: true, maxlength: 300 },
      city: { type: String, default: '', trim: true, maxlength: 120 },
      state: { type: String, default: '', trim: true, maxlength: 120 },
      country: { type: String, default: '', trim: true, maxlength: 120 },
      phone: { type: String, default: '', trim: true, maxlength: 40 },
      category: { type: String, default: 'General Retail', trim: true, maxlength: 120 },
      currency: { type: String, default: 'USD', trim: true, maxlength: 10 },
      description: { type: String, default: '', trim: true, maxlength: 600 },
    },
    isActive: { type: Boolean, default: true },
    registrationDate: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id?.toString?.() || ret.id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

retailerSchema.index({ ownerId: 1, isActive: 1 });
retailerSchema.index({ 'authorizedUsers.userId': 1 });

export const Retailer = mongoose.models.Retailer || mongoose.model('Retailer', retailerSchema);
