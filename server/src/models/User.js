import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 180,
      index: true,
    },
    storeName: { type: String, required: true, trim: true, maxlength: 160 },
    passwordHash: { type: String, required: true, select: true },
    role: {
      type: String,
      enum: ['retailer_admin', 'store_manager', 'analyst', 'admin', 'Retailer Admin'],
      default: 'retailer_admin',
    },
    activeRetailerId: { type: String, default: '', trim: true },
    tokenVersion: { type: Number, default: 0 },
    lastLoginAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        ret.id = ret._id?.toString?.() || ret.id;
        ret.fullName = ret.name;
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

userSchema.virtual('fullName').get(function getFullName() {
  return this.name;
});

export const User = mongoose.models.User || mongoose.model('User', userSchema);
